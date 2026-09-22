package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.GoogleCalendarProperties
import pt.adcca.controller.dto.ActiveSportResponse
import pt.adcca.controller.dto.ActivitySelectionRequest
import pt.adcca.controller.dto.AddActivityRequest
import pt.adcca.controller.dto.AthleteRenewalResponse
import pt.adcca.controller.dto.AthleteRequest
import pt.adcca.controller.dto.AthleteSearchResult
import pt.adcca.controller.dto.CreateEnrollmentRequest
import pt.adcca.controller.dto.DocumentSummary
import pt.adcca.controller.dto.EnrollmentSubmissionFieldsRequest
import pt.adcca.controller.dto.EnrollmentSubmissionResponse
import pt.adcca.controller.dto.ParentRenewalResponse
import pt.adcca.controller.dto.RenewEnrollmentRequest
import pt.adcca.controller.dto.WhatsAppGroupLinkDto
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.enums.ParentRelation
import pt.adcca.model.enums.SchoolYear
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.SeasonRepository
import java.time.Instant
import java.util.UUID

@Service
@Suppress("TooManyFunctions") // Enrollment orchestrator: create/renew/add-remove plus their helpers
class EnrollmentService(
    private val parentService: ParentService,
    private val athleteRepository: AthleteRepository,
    private val enrollmentSubmissionRepository: EnrollmentSubmissionRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val cognitoService: CognitoService,
    private val seasonRepository: SeasonRepository,
    private val activityRepository: ActivityRepository,
    private val teamService: TeamService,
    private val emailService: EmailService,
    private val googleCalendarService: GoogleCalendarService,
    private val googleCalendarProperties: GoogleCalendarProperties,
    private val documentService: DocumentService,
    private val capacityHelper: CapacityHelper,
    private val enrollmentCancellationService: EnrollmentCancellationService,
    private val athleteArchivingService: AthleteArchivingService,
) {

    /**
     * Resolves the status for a new enrollment in [activity] based on its capacity configuration.
     * Returns ACTIVE when there is room; WAITLISTED when full and the activity has a waiting list;
     * throws [BadRequestException] when full and the waiting list is disabled.
     */
    private fun resolveEnrollmentStatus(activity: Activity): EnrollmentStatus {
        // Lock the activity row for this transaction so concurrent enrollments serialize on the
        // capacity check and cannot both pass at the boundary.
        activityRepository.findByIdForUpdate(activity.id!!)
        val confirmed = enrollmentRepository.countByActivityIdAndStatus(activity.id!!, EnrollmentStatus.ACTIVE)
        return when (capacityHelper.decide(confirmed, activity.maxAthletes, activity.waitlistEnabled)) {
            CapacityDecision.ALLOW -> EnrollmentStatus.ACTIVE
            CapacityDecision.WAITLIST -> EnrollmentStatus.WAITLISTED
            CapacityDecision.BLOCK -> throw BadRequestException(
                Messages.ACTIVITY_FULL.format(activity.sport, activity.level),
            )
        }
    }

    @Transactional
    fun createEnrollment(request: CreateEnrollmentRequest): EnrollmentSubmissionResponse {
        if (!request.consentCancel || !request.consentData) {
            throw BadRequestException(Messages.ENROLLMENT_CONSENTS_REQUIRED)
        }

        val parent = parentService.findOrCreate(
            email = request.parent.email,
            name = request.parent.name,
            phone = request.parent.phone,
            nif = request.parent.nif,
            cc = request.parent.cc,
            ccValidity = request.parent.ccValidity,
            relation = ParentRelation.valueOf(request.parent.relation),
            whatsAppConsent = request.parent.whatsAppConsent,
        )

        val athlete = createAthlete(request = request.athlete, parent = parent)

        val activeSeason = seasonRepository.findByIsActiveTrue()
            .orElseThrow { BadRequestException(Messages.SEASON_NO_ACTIVE) }

        val submission = buildSubmission(request, athlete, parent, activeSeason.name)
        val savedSubmission = enrollmentSubmissionRepository.save(submission)

        // Side effects
        applyEnrollmentSideEffects(savedSubmission, athlete, activeSeason, parent)
        autoLinkSiblings(athlete, parent, submission)
        createCognitoAccount(parent.name, parent.email)

        return buildResponse(savedSubmission, athlete, parent)
    }

    @Transactional
    fun renewEnrollment(request: RenewEnrollmentRequest): EnrollmentSubmissionResponse {
        if (!request.consentCancel || !request.consentData) {
            throw BadRequestException(Messages.ENROLLMENT_CONSENTS_REQUIRED)
        }

        val athlete = athleteRepository.findById(request.athleteId)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(request.athleteId)) }

        val activeSeason = seasonRepository.findByIsActiveTrue()
            .orElseThrow { BadRequestException(Messages.SEASON_NO_ACTIVE) }

        // Validate athlete not already enrolled in the active season
        val existingEnrollments = enrollmentRepository.findActiveByAthleteIdAndSeason(athlete.id!!, activeSeason.name)
        if (existingEnrollments.isNotEmpty()) {
            throw BadRequestException(Messages.ENROLLMENT_ATHLETE_ALREADY_ENROLLED_SEASON)
        }

        // Update parent (find or create by email)
        val parent = parentService.findOrCreate(
            email = request.parent.email,
            name = request.parent.name,
            phone = request.parent.phone,
            nif = request.parent.nif,
            cc = request.parent.cc,
            ccValidity = request.parent.ccValidity,
            relation = ParentRelation.valueOf(request.parent.relation),
            whatsAppConsent = request.parent.whatsAppConsent,
        )

        // Update athlete fields
        updateAthleteFromRequest(athlete, request.athlete, parent)

        // Build submission and enrollments
        val submission = buildSubmission(request, athlete, parent, activeSeason.name)
        val savedSubmission = enrollmentSubmissionRepository.save(submission)

        // Side effects
        applyEnrollmentSideEffects(savedSubmission, athlete, activeSeason, parent)
        autoLinkSiblings(athlete, parent, submission)
        createCognitoAccount(parent.name, parent.email)

        // Renewing an archived athlete brings them back.
        athleteArchivingService.syncArchiveState(athlete.id!!, activeSeason.name)

        return buildResponse(savedSubmission, athlete, parent)
    }

    private fun updateAthleteFromRequest(athlete: Athlete, request: AthleteRequest, parent: Parent) {
        athlete.applyFieldsFrom(request)
        athlete.parent = parent
        athleteRepository.save(athlete)
    }

    private fun buildSubmission(
        request: EnrollmentSubmissionFieldsRequest,
        athlete: Athlete,
        parent: Parent,
        season: String,
    ): EnrollmentSubmission {
        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = season,
            hasSibling = request.hasSibling,
            isCoachChild = request.isCoachChild,
            consentCancel = request.consentCancel,
            consentData = request.consentData,
            consentImage = request.consentImage,
            observations = request.observations?.trim()?.ifBlank { null },
        )

        val enrollments = request.selections.map { sel ->
            val activity = activityRepository.findBySeasonAndSportAndLevel(
                season = season,
                sport = sel.sport,
                level = sel.level,
            ).firstOrNull()
                ?: throw BadRequestException(
                    Messages.ACTIVITY_NOT_FOUND_FOR_SELECTION.format(sel.sport, sel.level, season),
                )
            Enrollment(
                submission = submission,
                athlete = athlete,
                activity = activity,
                status = resolveEnrollmentStatus(activity),
            )
        }
        submission.enrollments.addAll(enrollments)
        return submission
    }

    @Transactional
    fun addActivities(request: AddActivityRequest): EnrollmentSubmissionResponse {
        if (request.selections.isEmpty() && request.removals.isEmpty()) {
            throw BadRequestException(Messages.ENROLLMENT_NO_CHANGES)
        }

        val athlete = athleteRepository.findById(request.athleteId)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(request.athleteId)) }

        val parent = athlete.parent

        val activeSeason = seasonRepository.findByIsActiveTrue()
            .orElseThrow { BadRequestException(Messages.SEASON_NO_ACTIVE) }

        // Apply removals first: cancel matching live (ACTIVE/WAITLISTED) enrollments. Stale removals
        // (no matching live enrollment) are silently skipped — the desired end state already holds.
        val removedLabels = applyRemovals(athlete.id!!, activeSeason.name, request.removals)

        val response: EnrollmentSubmissionResponse
        val addedLabels: List<String>

        if (request.selections.isEmpty()) {
            // Remove-only request: no new submission to create.
            addedLabels = emptyList()
            response = buildRemovalOnlyResponse(athlete, parent)
        } else {
            validateNoDuplicateEnrollments(athlete.id!!, activeSeason.name, request.selections)

            // Get consents from the most recent submission for this athlete
            val latestSubmission = enrollmentSubmissionRepository.findByAthleteId(athlete.id!!)
                .maxByOrNull { it.createdAt ?: Instant.MIN }

            val submission =
                buildAddActivitySubmission(athlete, parent, activeSeason.name, latestSubmission, request.selections)
            val savedSubmission = enrollmentSubmissionRepository.save(submission)

            // Team assignment + calendars, but not the enrollment-confirmation email: a single
            // change-summary email covers both adds and removes below.
            applyEnrollmentSideEffects(savedSubmission, athlete, activeSeason, parent, sendConfirmationEmail = false)

            addedLabels = savedSubmission.enrollments.map { "${it.activity.sport} - ${it.activity.level}" }
            response = buildResponse(savedSubmission, athlete, parent)
        }

        // Reconcile archive state once, after both removals and additions are applied.
        athleteArchivingService.syncArchiveState(athlete.id!!, activeSeason.name)

        // One summary email for the whole change (suppressed internally when nothing changed).
        emailService.sendEnrollmentChanges(parent, athlete.name, addedLabels, removedLabels, activeSeason.name)

        return response
    }

    /**
     * Cancels the athlete's ACTIVE/WAITLISTED enrollments matching [removals] for [season]. Each
     * cancellation runs the shared side effects (free spot, waitlist promotion, calendar revoke).
     * Removals with no matching live enrollment are ignored (idempotent).
     */
    private fun applyRemovals(
        athleteId: UUID,
        season: String,
        removals: List<ActivitySelectionRequest>,
    ): List<String> {
        if (removals.isEmpty()) return emptyList()

        val live = enrollmentRepository.findActiveOrWaitlistedByAthleteIdAndSeason(athleteId, season)
        val liveByKey = live.associateBy { "${it.activity.sport}::${it.activity.level}" }

        val removed = mutableListOf<String>()
        for ((sport, level) in removals) {
            liveByKey["$sport::$level"]?.let {
                enrollmentCancellationService.cancel(it)
                removed.add("${it.activity.sport} - ${it.activity.level}")
            }
        }
        return removed
    }

    private fun buildRemovalOnlyResponse(athlete: Athlete, parent: Parent): EnrollmentSubmissionResponse =
        EnrollmentSubmissionResponse(
            submissionId = "",
            athleteId = athlete.id.toString(),
            parentId = parent.id.toString(),
            enrollmentCount = 0,
            athleteName = athlete.name,
            whatsappLinks = emptyList(),
        )

    private fun validateNoDuplicateEnrollments(
        athleteId: UUID,
        season: String,
        selections: List<ActivitySelectionRequest>,
    ) {
        val currentEnrollments = enrollmentRepository.findActiveByAthleteIdAndSeason(athleteId, season)
        val alreadyEnrolled = currentEnrollments.map { "${it.activity.sport}::${it.activity.level}" }.toSet()

        for ((sport, level) in selections) {
            if ("$sport::$level" in alreadyEnrolled) {
                throw BadRequestException(Messages.ENROLLMENT_ACTIVITY_ALREADY_ENROLLED.format(sport, level))
            }
        }
    }

    private fun buildAddActivitySubmission(
        athlete: Athlete,
        parent: Parent,
        season: String,
        latestSubmission: EnrollmentSubmission?,
        selections: List<ActivitySelectionRequest>,
    ): EnrollmentSubmission {
        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = season,
            hasSibling = latestSubmission?.hasSibling ?: false,
            isCoachChild = latestSubmission?.isCoachChild ?: false,
            consentCancel = latestSubmission?.consentCancel ?: true,
            consentData = latestSubmission?.consentData ?: true,
            consentImage = latestSubmission?.consentImage,
        )

        val enrollments = selections.map { sel ->
            val activity = activityRepository.findBySeasonAndSportAndLevel(
                season = season,
                sport = sel.sport,
                level = sel.level,
            ).firstOrNull()
                ?: throw BadRequestException(
                    Messages.ACTIVITY_NOT_FOUND_FOR_SELECTION.format(sel.sport, sel.level, season),
                )
            Enrollment(
                submission = submission,
                athlete = athlete,
                activity = activity,
                status = resolveEnrollmentStatus(activity),
            )
        }
        submission.enrollments.addAll(enrollments)
        return submission
    }

    private fun applyEnrollmentSideEffects(
        submission: EnrollmentSubmission,
        athlete: Athlete,
        season: Season,
        parent: Parent,
        sendConfirmationEmail: Boolean = true,
    ) {
        // Only confirmed (ACTIVE) enrollments get a team, calendar access and appear in the
        // confirmation email. Waitlisted enrollments are held until a spot frees up.
        val confirmed = submission.enrollments.filter { it.status == EnrollmentStatus.ACTIVE }

        confirmed.forEach { enrollment ->
            teamService.assignAthleteToDefaultTeam(
                activityId = enrollment.activity.id!!,
                athleteId = athlete.id!!,
            )
        }

        if (confirmed.isNotEmpty()) {
            shareCalendarsWithParent(submission, season, parent.email)
            if (sendConfirmationEmail) {
                val activityLabels = confirmed.map { "${it.activity.sport} - ${it.activity.level}" }
                emailService.sendEnrollmentConfirmation(parent, athlete.name, activityLabels, season.name)
            }
        }
    }

    private fun buildResponse(
        submission: EnrollmentSubmission,
        athlete: Athlete,
        parent: Parent,
    ): EnrollmentSubmissionResponse {
        val whatsappLinks = submission.enrollments
            .filter { it.status == EnrollmentStatus.ACTIVE }
            .mapNotNull { enrollment ->
                enrollment.activity.whatsappGroupLink?.let { link ->
                    WhatsAppGroupLinkDto(
                        sport = enrollment.activity.sport,
                        level = enrollment.activity.level,
                        link = link,
                    )
                }
            }

        return EnrollmentSubmissionResponse(
            submissionId = submission.id.toString(),
            athleteId = athlete.id.toString(),
            parentId = parent.id.toString(),
            enrollmentCount = submission.enrollments.size,
            athleteName = athlete.name,
            whatsappLinks = whatsappLinks,
        )
    }

    private fun createCognitoAccount(name: String, email: String) {
        val nameParts = name.split(" ", limit = 2)
        cognitoService.createParentAccount(
            email = email,
            givenName = nameParts.first(),
            familyName = nameParts.getOrElse(1) { "" },
        )
    }

    /**
     * Auto-links siblings and sets hasSibling flag when same parent has other athletes.
     */
    private fun autoLinkSiblings(athlete: Athlete, parent: Parent, submission: EnrollmentSubmission) {
        val existingSiblings = athleteRepository.findByParentId(parent.id!!)
            .filter { it.id != athlete.id }

        if (existingSiblings.isEmpty()) return

        // Set hasSibling on submission
        submission.hasSibling = true
        enrollmentSubmissionRepository.save(submission)

        // Create explicit sibling links
        for (sibling in existingSiblings) {
            if (!athlete.siblings.contains(sibling)) {
                athlete.siblings.add(sibling)
                sibling.siblings.add(athlete)
                athleteRepository.save(sibling)
            }
        }
        athleteRepository.save(athlete)
    }

    /**
     * Shares relevant Google Calendars with the parent (fire-and-forget).
     * - Futsal/Voleibol: team calendar + season calendar
     * - Other sports: season calendar only
     */
    @Suppress("TooGenericExceptionCaught")
    private fun shareCalendarsWithParent(
        submission: EnrollmentSubmission,
        season: Season,
        parentEmail: String,
    ) {
        try {
            // Share season calendar with parent (all sports)
            season.googleCalendarId?.let { calId ->
                googleCalendarService.shareWithReader(calId, parentEmail)
            }

            // Share team calendars for calendar sports (confirmed enrollments only)
            val calendarSports = googleCalendarProperties.calendarSports
            submission.enrollments
                .filter { it.status == EnrollmentStatus.ACTIVE && it.activity.sport in calendarSports }
                .forEach { enrollment ->
                    val team = teamService.getOrCreateDefaultTeam(enrollment.activity.id!!)
                    team.googleCalendarId?.let { calId ->
                        googleCalendarService.shareWithReader(calId, parentEmail)
                    }
                }
        } catch (e: Exception) {
            // Never fail enrollment due to calendar sharing
            org.slf4j.LoggerFactory.getLogger(EnrollmentService::class.java)
                .error("Failed to share calendars with {}: {}", parentEmail, e.message)
        }
    }

    private fun createAthlete(request: AthleteRequest, parent: Parent): Athlete {
        val athlete = AthleteFactory.create(
            name = request.name,
            birthDate = request.birthDate,
            gender = request.gender,
            schoolYear = request.schoolYear,
            nif = request.nif,
            cc = request.cc,
            ccValidity = request.ccValidity,
            niss = request.niss,
            healthNumber = request.healthNumber,
            address = request.address,
            zipCode = request.zipCode,
            city = request.city,
            phone = request.phone,
            height = request.height,
            weight = request.weight,
            isCaldinhasStudent = request.isCaldinhasStudent,
            parent = parent,
        )
        return athleteRepository.save(athlete)
    }

    @Transactional(readOnly = true)
    fun searchAthletes(name: String, filter: String? = null): List<AthleteSearchResult> {
        if (name.isBlank() || name.length < MIN_SEARCH_LENGTH) {
            return emptyList()
        }

        val athletes = athleteRepository.searchByNameActive(name.trim())

        val filtered = if (filter != null) {
            val activeSeason = seasonRepository.findByIsActiveTrue().orElse(null)
                ?: return athletes.take(MAX_SEARCH_RESULTS).map { it.toSearchResult() }

            when (filter.uppercase()) {
                "RENEWAL" -> athletes.filter { athlete ->
                    enrollmentRepository.findActiveByAthleteIdAndSeason(athlete.id!!, activeSeason.name).isEmpty()
                }
                "ADD_ACTIVITY" -> athletes.filter { athlete ->
                    enrollmentRepository.findActiveByAthleteIdAndSeason(athlete.id!!, activeSeason.name).isNotEmpty()
                }
                else -> athletes
            }
        } else {
            athletes
        }

        return filtered.take(MAX_SEARCH_RESULTS).map { it.toSearchResult() }
    }

    private fun Athlete.toSearchResult() = AthleteSearchResult(
        id = this.id.toString(),
        name = this.name,
        birthDate = this.birthDate,
    )

    @Transactional(readOnly = true)
    fun getAthleteRenewalData(id: UUID): AthleteRenewalResponse {
        val athlete = athleteRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(id)) }
        val parent = athlete.parent

        val suggestedSchoolYear = SchoolYear.next(athlete.schoolYear)

        val activeSeason = seasonRepository.findByIsActiveTrue().orElse(null)
        val alreadyEnrolled = activeSeason?.let {
            enrollmentRepository.findActiveByAthleteIdAndSeason(athlete.id!!, it.name).isNotEmpty()
        } ?: false

        val athleteDocs = documentService.getDocuments(EntityType.ATHLETE, athlete.id!!)
        val parentDocs = documentService.getDocuments(EntityType.PARENT, parent.id!!)
        val documents = (athleteDocs + parentDocs).map { doc ->
            DocumentSummary(
                entityType = doc.entityType,
                docType = doc.docType,
                fileName = doc.fileName,
                uploadedAt = doc.uploadedAt,
            )
        }

        return AthleteRenewalResponse(
            id = athlete.id.toString(),
            name = athlete.name,
            birthDate = athlete.birthDate,
            gender = athlete.gender.name,
            schoolYear = athlete.schoolYear,
            suggestedSchoolYear = suggestedSchoolYear,
            nif = athlete.nif,
            cc = athlete.cc,
            ccValidity = athlete.ccValidity,
            niss = athlete.niss,
            healthNumber = athlete.healthNumber,
            address = athlete.address,
            zipCode = athlete.zipCode,
            city = athlete.city,
            phone = athlete.phone,
            height = athlete.height,
            weight = athlete.weight,
            caldinhasStudent = athlete.isCaldinhasStudent,
            parent = ParentRenewalResponse(
                name = parent.name,
                email = parent.email,
                phone = parent.phone,
                nif = parent.nif,
                cc = parent.cc,
                ccValidity = parent.ccValidity,
                relation = parent.relation.name,
                whatsAppConsent = parent.whatsAppConsent,
            ),
            documents = documents,
            alreadyEnrolledInActiveSeason = alreadyEnrolled,
        )
    }

    @Transactional(readOnly = true)
    fun getAthleteActiveSports(id: UUID): List<ActiveSportResponse> {
        val athlete = athleteRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(id)) }

        val activeSeason = seasonRepository.findByIsActiveTrue()
            .orElseThrow { BadRequestException(Messages.SEASON_NO_ACTIVE) }

        return enrollmentRepository
            .findActiveOrWaitlistedByAthleteIdAndSeason(athlete.id!!, activeSeason.name)
            .map { enrollment ->
                ActiveSportResponse(
                    sport = enrollment.activity.sport,
                    level = enrollment.activity.level,
                    status = enrollment.status.name,
                    waitlistRank = waitlistRankOf(enrollment),
                )
            }
    }

    /**
     * 1-based FIFO position of a WAITLISTED enrollment within its activity's waiting list
     * (ordered by createdAt, matching promotion order). Null for non-waitlisted enrollments.
     */
    private fun waitlistRankOf(enrollment: Enrollment): Int? {
        if (enrollment.status != EnrollmentStatus.WAITLISTED) return null
        val waitlist = enrollmentRepository.findByActivityIdAndStatusOrderByCreatedAtAsc(
            enrollment.activity.id!!,
            EnrollmentStatus.WAITLISTED,
        )
        val index = waitlist.indexOfFirst { it.id == enrollment.id }
        return if (index >= 0) index + 1 else null
    }

    private companion object {
        const val MIN_SEARCH_LENGTH = 3
        const val MAX_SEARCH_RESULTS = 10
    }
}
