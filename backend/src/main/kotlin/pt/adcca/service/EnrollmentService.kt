package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.GoogleCalendarProperties
import pt.adcca.controller.dto.ActivitySelectionRequest
import pt.adcca.controller.dto.AddActivityRequest
import pt.adcca.controller.dto.AthleteRenewalResponse
import pt.adcca.controller.dto.AthleteRequest
import pt.adcca.controller.dto.AthleteSearchResult
import pt.adcca.controller.dto.CreateEnrollmentRequest
import pt.adcca.controller.dto.DocumentSummary
import pt.adcca.controller.dto.EnrollmentSubmissionResponse
import pt.adcca.controller.dto.ParentRenewalResponse
import pt.adcca.controller.dto.RenewEnrollmentRequest
import pt.adcca.controller.dto.WhatsAppGroupLinkDto
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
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
) {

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

        // Auto-assign athlete to default team for each activity
        savedSubmission.enrollments.forEach { enrollment ->
            teamService.assignAthleteToDefaultTeam(
                activityId = enrollment.activity.id!!,
                athleteId = athlete.id!!,
            )
        }

        // Auto-link siblings if same parent already has other athletes
        autoLinkSiblings(athlete, parent, submission)

        // Fire-and-forget: share Google Calendars with parent
        shareCalendarsWithParent(savedSubmission, activeSeason, parent.email)

        createCognitoAccount(parent.name, parent.email)

        // Send confirmation email
        val activityLabels = savedSubmission.enrollments.map { "${it.activity.sport} - ${it.activity.level}" }
        emailService.sendEnrollmentConfirmation(parent, athlete.name, activityLabels, activeSeason.name)

        // Collect WhatsApp group links from enrolled activities
        val whatsappLinks = savedSubmission.enrollments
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
            submissionId = savedSubmission.id.toString(),
            athleteId = athlete.id.toString(),
            parentId = parent.id.toString(),
            enrollmentCount = submission.enrollments.size,
            athleteName = athlete.name,
            whatsappLinks = whatsappLinks,
        )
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
        val submission = buildRenewalSubmission(request, athlete, parent, activeSeason.name)
        val savedSubmission = enrollmentSubmissionRepository.save(submission)

        // Side effects
        savedSubmission.enrollments.forEach { enrollment ->
            teamService.assignAthleteToDefaultTeam(
                activityId = enrollment.activity.id!!,
                athleteId = athlete.id!!,
            )
        }

        autoLinkSiblings(athlete, parent, submission)
        shareCalendarsWithParent(savedSubmission, activeSeason, parent.email)
        createCognitoAccount(parent.name, parent.email)

        val activityLabels = savedSubmission.enrollments.map { "${it.activity.sport} - ${it.activity.level}" }
        emailService.sendEnrollmentConfirmation(parent, athlete.name, activityLabels, activeSeason.name)

        return buildResponse(savedSubmission, athlete, parent)
    }

    private fun updateAthleteFromRequest(athlete: Athlete, request: AthleteRequest, parent: Parent) {
        athlete.name = request.name.trim()
        athlete.birthDate = request.birthDate
        athlete.gender = pt.adcca.model.enums.Gender.valueOf(request.gender)
        athlete.schoolYear = request.schoolYear
        athlete.nif = request.nif?.ifBlank { null }
        athlete.cc = request.cc?.ifBlank { null }
        athlete.ccValidity = request.ccValidity
        athlete.niss = request.niss?.ifBlank { null }
        athlete.healthNumber = request.healthNumber?.ifBlank { null }
        athlete.address = request.address?.ifBlank { null }
        athlete.zipCode = request.zipCode?.ifBlank { null }
        athlete.city = request.city?.ifBlank { null }
        athlete.phone = request.phone?.ifBlank { null }
        athlete.height = request.height
        athlete.weight = request.weight
        athlete.isCaldinhasStudent = request.isCaldinhasStudent
        athlete.parent = parent
        athleteRepository.save(athlete)
    }

    private fun buildRenewalSubmission(
        request: RenewEnrollmentRequest,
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
            )
        }
        submission.enrollments.addAll(enrollments)
        return submission
    }

    @Transactional
    fun addActivities(request: AddActivityRequest): EnrollmentSubmissionResponse {
        val athlete = athleteRepository.findById(request.athleteId)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(request.athleteId)) }

        val parent = athlete.parent

        val activeSeason = seasonRepository.findByIsActiveTrue()
            .orElseThrow { BadRequestException(Messages.SEASON_NO_ACTIVE) }

        // Check for duplicate enrollments
        validateNoDuplicateEnrollments(athlete.id!!, activeSeason.name, request.selections)

        // Get consents from the most recent submission for this athlete
        val latestSubmission = enrollmentSubmissionRepository.findByAthleteId(athlete.id!!)
            .maxByOrNull { it.createdAt ?: Instant.MIN }

        val submission =
            buildAddActivitySubmission(athlete, parent, activeSeason.name, latestSubmission, request.selections)
        val savedSubmission = enrollmentSubmissionRepository.save(submission)

        // Side effects: team assignment, calendars, email
        applyEnrollmentSideEffects(savedSubmission, athlete, activeSeason, parent)

        return buildResponse(savedSubmission, athlete, parent)
    }

    private fun validateNoDuplicateEnrollments(
        athleteId: UUID,
        season: String,
        selections: List<ActivitySelectionRequest>,
    ) {
        val currentEnrollments = enrollmentRepository.findActiveByAthleteIdAndSeason(athleteId, season)
        val alreadyEnrolled = currentEnrollments.map { "${it.activity.sport}::${it.activity.level}" }.toSet()

        for (sel in selections) {
            if ("${sel.sport}::${sel.level}" in alreadyEnrolled) {
                throw BadRequestException(Messages.ENROLLMENT_ACTIVITY_ALREADY_ENROLLED.format(sel.sport, sel.level))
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
    ) {
        submission.enrollments.forEach { enrollment ->
            teamService.assignAthleteToDefaultTeam(
                activityId = enrollment.activity.id!!,
                athleteId = athlete.id!!,
            )
        }

        shareCalendarsWithParent(submission, season, parent.email)

        val activityLabels = submission.enrollments.map { "${it.activity.sport} - ${it.activity.level}" }
        emailService.sendEnrollmentConfirmation(parent, athlete.name, activityLabels, season.name)
    }

    private fun buildResponse(
        submission: EnrollmentSubmission,
        athlete: Athlete,
        parent: Parent,
    ): EnrollmentSubmissionResponse {
        val whatsappLinks = submission.enrollments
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

    private fun buildSubmission(
        request: CreateEnrollmentRequest,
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
                    Messages.ACTIVITY_NOT_FOUND_FOR_SELECTION.format(
                        sel.sport,
                        sel.level,
                        season,
                    ),
                )
            Enrollment(
                submission = submission,
                athlete = athlete,
                activity = activity,
            )
        }
        submission.enrollments.addAll(enrollments)
        return submission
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

            // Share team calendars for calendar sports
            val calendarSports = googleCalendarProperties.calendarSports
            submission.enrollments
                .filter { it.activity.sport in calendarSports }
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

        val athletes = athleteRepository.searchByName(name.trim())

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
    fun getAthleteActiveSports(id: UUID): List<ActivitySelectionRequest> {
        val athlete = athleteRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(id)) }

        val activeSeason = seasonRepository.findByIsActiveTrue()
            .orElseThrow { BadRequestException(Messages.SEASON_NO_ACTIVE) }

        return enrollmentRepository.findActiveByAthleteIdAndSeason(athlete.id!!, activeSeason.name)
            .map { enrollment ->
                ActivitySelectionRequest(
                    sport = enrollment.activity.sport,
                    level = enrollment.activity.level,
                )
            }
    }

    private companion object {
        const val MIN_SEARCH_LENGTH = 3
        const val MAX_SEARCH_RESULTS = 10
    }
}
