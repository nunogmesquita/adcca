package pt.adcca.service

import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.ActiveSportResponse
import pt.adcca.controller.dto.ActivitySelectionRequest
import pt.adcca.controller.dto.AddActivityRequest
import pt.adcca.controller.dto.AthleteRenewalResponse
import pt.adcca.controller.dto.AthleteRequest
import pt.adcca.controller.dto.CalendarLinkDto
import pt.adcca.controller.dto.CreateEnrollmentRequest
import pt.adcca.controller.dto.DocumentSummary
import pt.adcca.controller.dto.EnrollmentOutcomeDto
import pt.adcca.controller.dto.EnrollmentSubmissionFieldsRequest
import pt.adcca.controller.dto.EnrollmentSubmissionResponse
import pt.adcca.controller.dto.ParentRenewalResponse
import pt.adcca.controller.dto.RenewEnrollmentRequest
import pt.adcca.controller.dto.WhatsAppGroupLinkDto
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.ArchivedReason
import pt.adcca.model.Athlete
import pt.adcca.model.ConsentSource
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.ParentRelation
import pt.adcca.model.enums.SchoolYear
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.service.familychanges.SubmissionSnapshot

@Service
@Suppress("TooManyFunctions") // Enrollment orchestrator: create/renew/add-remove plus their helpers
class EnrollmentService(
    private val parentService: ParentService,
    private val athleteRepository: AthleteRepository,
    private val enrollmentSubmissionRepository: EnrollmentSubmissionRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val seasonRepository: SeasonRepository,
    private val activityRepository: ActivityRepository,
    private val teamService: TeamService,
    private val emailService: EmailService,
    private val documentService: DocumentService,
    private val enrollmentStatusResolver: EnrollmentStatusResolver,
    private val enrollmentCancellationService: EnrollmentCancellationService,
    private val athleteArchivingService: AthleteArchivingService,
    private val eventPublisher: org.springframework.context.ApplicationEventPublisher,
    private val duplicateCheck: pt.adcca.service.identity.DuplicateCheck,
    private val uploadGrantService: UploadGrantService,
    private val measurementService: AthleteMeasurementService,
    private val discountClaimService: pt.adcca.service.discounts.DiscountClaimService,
    private val parentRepository: pt.adcca.repository.ParentRepository,
    private val clock: Clock,
) {

    /**
     * Enrolls a new athlete on behalf of [verifiedEmail], the parent who proved they control it via
     * email OTP (the controller checks the form's email is that one).
     */
    @Transactional
    fun createEnrollment(
        request: CreateEnrollmentRequest,
        verifiedEmail: String,
        idempotencyKey: String? = null,
    ): EnrollmentSubmissionResponse {
        if (!request.consentCancel || !request.consentData) {
            throw BadRequestException(Messages.ENROLLMENT_CONSENTS_REQUIRED)
        }
        val key = idempotencyKey?.trim()?.take(IDEMPOTENCY_KEY_LENGTH)?.ifBlank { null }
        key?.let { enrollmentSubmissionRepository.findByIdempotencyKey(it) }?.let { prior ->
            // The same form sent again (retry, double tap): answer as the first time.
            if (prior.parent.email != verifiedEmail) throw ConflictException(Messages.ENROLLMENT_CHILD_ALREADY_ENROLLED)
            return buildResponse(prior, prior.athlete, prior.parent, setOfNotNull(prior.athlete.id))
        }

        // An existing parent with this email is reused but never overwritten.
        val parent = parentService.findOrCreateForVerifiedSubmission(
            verifiedEmail = verifiedEmail,
            name = request.parent.name,
            phone = request.parent.phone,
            nif = request.parent.nif,
            cc = request.parent.cc,
            ccValidity = request.parent.ccValidity,
            relation = ParentRelation.valueOf(request.parent.relation),
            whatsAppConsent = request.parent.whatsAppConsent,
            idDocumentType = request.parent.idDocumentType,
        )

        // One family's sign-ups run one after the other, so a form sent twice finds the first child.
        parentRepository.lockById(parent.id!!)
        refuseChildAlreadyEnrolled(parent, request)

        val athlete = athleteRepository.save(AthleteFactory.create(request = request.athlete, parent = parent))
        measurementService.reconcile(athlete)

        // Server-side duplicate re-check (the frontend match is UX only). Records a review for
        // admin follow-up after commit; never blocks the enrollment.
        duplicateCheck.afterCommit(athlete.id!!)

        val activeSeason = seasonRepository.findByIsActiveTrue()
            .orElseThrow { BadRequestException(Messages.SEASON_NO_ACTIVE) }

        val submission = buildSubmission(request, athlete, parent, activeSeason.name)
        submission.idempotencyKey = key
        submission.snapshot = SubmissionSnapshot.of(submission)
        val savedSubmission = enrollmentSubmissionRepository.save(submission)

        // Side effects
        applyEnrollmentSideEffects(savedSubmission, athlete, activeSeason, parent)
        autoLinkSiblings(athlete, parent)
        discountClaimService.record(
            athlete,
            request.hasSibling == true,
            request.isCoachChild,
            newEducatorChild = athlete.isEducatorChild,
        )

        // Uploads after a sign-up may only target what it created: the new athlete. The parent's
        // own documents stay with admins and the gated renewal flow.
        return buildResponse(savedSubmission, athlete, parent, setOfNotNull(athlete.id))
    }

    /**
     * A new sign-up for a child of [parent] (same name and birth date) who already has a live
     * enrollment this season is a form sent twice, or should have been "Adicionar atividade".
     */
    private fun refuseChildAlreadyEnrolled(parent: Parent, request: CreateEnrollmentRequest) {
        val season = seasonRepository.findByIsActiveTrue().orElse(null)?.name ?: return
        val child = ChildIdentity.Child(null, request.athlete.name, request.athlete.birthDate)
        val enrolled = athleteRepository.findByParentIdAndDeletedAtIsNull(parent.id!!)
            .filter { ChildIdentity.same(ChildIdentity.Child(null, it.name, it.birthDate), child) }
            .any { enrollmentRepository.findActiveOrWaitlistedByAthleteIdAndSeason(it.id!!, season).isNotEmpty() }
        if (enrolled) throw ConflictException(Messages.ENROLLMENT_CHILD_ALREADY_ENROLLED)
    }

    /**
     * Renews an athlete for the active season on behalf of [verifiedEmail], the parent who proved
     * ownership via email OTP. The parent record is always the verified one: the email typed into
     * the form is ignored, so a renewal can never move the athlete onto another family.
     */
    @Transactional
    fun renewEnrollment(request: RenewEnrollmentRequest, verifiedEmail: String): EnrollmentSubmissionResponse {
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

        // Update the verified parent's details (never re-keyed to the email typed in the form)
        val parent = parentService.findOrCreate(
            email = verifiedEmail,
            name = request.parent.name,
            phone = request.parent.phone,
            nif = request.parent.nif,
            cc = request.parent.cc,
            ccValidity = request.parent.ccValidity,
            relation = ParentRelation.valueOf(request.parent.relation),
            whatsAppConsent = request.parent.whatsAppConsent,
            idDocumentType = request.parent.idDocumentType,
        )

        // Update athlete fields; a "Sim" to the educator question only goes to the bell if it is new.
        val wasEducatorChild = athlete.isEducatorChild
        updateAthleteFromRequest(athlete, request.athlete, parent)

        // Build submission and enrollments
        val submission = buildSubmission(request, athlete, parent, activeSeason.name)
        submission.snapshot = SubmissionSnapshot.of(submission)
        val savedSubmission = enrollmentSubmissionRepository.save(submission)

        // Side effects
        applyEnrollmentSideEffects(savedSubmission, athlete, activeSeason, parent)
        autoLinkSiblings(athlete, parent)
        discountClaimService.record(
            athlete,
            request.hasSibling == true,
            request.isCoachChild,
            newEducatorChild = athlete.isEducatorChild && !wasEducatorChild,
        )

        // Renewing an archived athlete brings them back (and their parent).
        athleteArchivingService.syncArchiveState(
            athlete.id!!,
            activeSeason.name,
            actor = AthleteEventService.parent(verifiedEmail),
        )

        // The verified parent may upload for their athlete and for themselves.
        return buildResponse(savedSubmission, athlete, parent, setOfNotNull(athlete.id, parent.id))
    }

    private fun updateAthleteFromRequest(athlete: Athlete, request: AthleteRequest, parent: Parent) {
        athlete.applyFieldsFrom(request)
        athlete.parent = parent
        athleteRepository.save(athlete)
        measurementService.reconcile(athlete)
    }

    /**
     * Builds a parent-submitted enrollment. The form's sibling and coach-child claims are ignored for
     * billing: they are noted for admins, and an unconfirmed one waits in the admin bell
     * (DiscountClaimService). Sibling status is derived, never stored.
     */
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
            observations = withDiscountClaims(request),
        )
        submission.recordConsents(request.consentCancel, request.consentData, request.consentImage, ConsentSource.FORM)
        request.consentImage?.let { athlete.imageConsent = it }

        submission.enrollments.addAll(buildEnrollments(submission, athlete, season, request.selections))
        return submission
    }

    /**
     * Resolves each selection to its activity for [season] and builds an [Enrollment] tied to
     * [submission]. Throws [BadRequestException] if a selection has no matching activity.
     */
    private fun buildEnrollments(
        submission: EnrollmentSubmission,
        athlete: Athlete,
        season: String,
        selections: List<ActivitySelectionRequest>,
    ): List<Enrollment> = selections.map { sel ->
        val activity = activityRepository.findBySeasonAndSportAndLevel(
            season = season,
            sport = sel.sport,
            level = sel.level,
        ).firstOrNull()
            ?: throw BadRequestException(
                Messages.ACTIVITY_NOT_FOUND_FOR_SELECTION.format(sel.sport, sel.level, season),
            )
        // Parents enrol eligible athletes only; the form already offers nothing else.
        ActivityEligibility.requireEligible(athlete, activity)
        Enrollment(
            submission = submission,
            athlete = athlete,
            activity = activity,
            effectiveStartDate = BillingCalendar.effectiveStartDate(activity.startDate, LocalDate.now(clock)),
            status = enrollmentStatusResolver.resolve(activity),
        )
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

        // A swap to a full activity keeps the old one until the new one has a place, unless the
        // parent chose to cancel it anyway.
        val keepRemovals = request.removals.isNotEmpty() && !request.cancelRemovalsIfWaitlisted &&
            anyWaitlisted(activeSeason.name, request.selections)
        val kept = if (keepRemovals) liveMatching(athlete.id!!, activeSeason.name, request.removals) else emptyList()

        // Apply removals first: cancel matching live (ACTIVE/WAITLISTED) enrollments. Stale removals
        // (no matching live enrollment) are silently skipped — the desired end state already holds.
        val removedLabels = if (keepRemovals) {
            emptyList()
        } else {
            applyRemovals(
                athlete.id!!,
                activeSeason.name,
                request.removals,
            )
        }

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
            submission.snapshot = SubmissionSnapshot.of(submission)
            val savedSubmission = enrollmentSubmissionRepository.save(submission)

            // Team assignment, but not the enrollment-confirmation email: a single
            // change-summary email covers both adds and removes below.
            applyEnrollmentSideEffects(savedSubmission, athlete, activeSeason, parent, sendConfirmationEmail = false)

            savedSubmission.enrollments.firstOrNull { it.status == EnrollmentStatus.WAITLISTED }?.let { waiting ->
                kept.forEach { it.replacedByEnrollmentId = waiting.id }
            }
            addedLabels = savedSubmission.enrollments.map { it.emailLabel(waitlistRankOf(it)) }
            response = buildResponse(savedSubmission, athlete, parent)
        }

        // Reconcile archive state once, after both removals and additions are applied.
        athleteArchivingService.syncArchiveState(
            athlete.id!!,
            activeSeason.name,
            ArchivedReason.PARENT_REMOVED_ACTIVITIES,
            actor = AthleteEventService.parent(parent.email),
        )

        // One summary email for the whole change (suppressed internally when nothing changed).
        emailService.sendEnrollmentChanges(parent, athlete.name, addedLabels, removedLabels, activeSeason.name)

        return response
    }

    /**
     * A verified parent cancels one of their athlete's enrollments; when it was the last live one the
     * athlete is archived, exactly as when the parent removes the last activity. The parent gets the
     * same change-summary email as for removing it in the add-activity flow.
     */
    @Transactional
    fun parentCancel(enrollmentId: UUID, verifiedEmail: String) {
        val enrollment = enrollmentRepository.findById(enrollmentId)
            .orElseThrow { NotFoundException(Messages.ENROLLMENT_NOT_FOUND.format(enrollmentId)) }
        if (enrollment.status == EnrollmentStatus.CANCELLED) {
            throw BadRequestException(Messages.ENROLLMENT_ALREADY_CANCELLED)
        }
        enrollmentCancellationService.cancel(enrollment)
        athleteArchivingService.syncArchiveState(
            enrollment.athlete.id!!,
            enrollment.activity.season,
            ArchivedReason.PARENT_REMOVED_ACTIVITIES,
            actor = AthleteEventService.parent(verifiedEmail),
        )
        val athlete = enrollment.athlete
        emailService.sendEnrollmentChanges(
            athlete.parent,
            athlete.name,
            emptyList(),
            listOf("${enrollment.activity.sport} - ${enrollment.activity.level}"),
            enrollment.activity.season,
        )
    }

    /**
     * Cancels the athlete's ACTIVE/WAITLISTED enrollments matching [removals] for [season]. Each
     * cancellation runs the shared side effects (free spot, waitlist promotion).
     * Removals with no matching live enrollment are ignored (idempotent).
     */
    /** Whether any of [selections] would only get a waitlist place right now. */
    private fun anyWaitlisted(season: String, selections: List<ActivitySelectionRequest>): Boolean =
        selections.any { sel ->
            activityRepository.findBySeasonAndSportAndLevel(season = season, sport = sel.sport, level = sel.level)
                .firstOrNull()
                ?.let { enrollmentStatusResolver.resolve(it) == EnrollmentStatus.WAITLISTED } == true
        }

    private fun liveMatching(
        athleteId: UUID,
        season: String,
        removals: List<ActivitySelectionRequest>,
    ): List<Enrollment> {
        val keys = removals.map { "${it.sport}::${it.level}" }.toSet()
        return enrollmentRepository.findActiveOrWaitlistedByAthleteIdAndSeason(athleteId, season)
            .filter { "${it.activity.sport}::${it.activity.level}" in keys }
    }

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

    /** Keeps the parent's discount declarations visible to admins, who decide whether they apply. */
    private fun withDiscountClaims(request: EnrollmentSubmissionFieldsRequest): String? {
        val claims = listOfNotNull(
            Messages.CLAIMED_SIBLING_DISCOUNT.takeIf { request.hasSibling == true },
            Messages.CLAIMED_COACH_CHILD_DISCOUNT.takeIf { request.isCoachChild },
        )
        val notes = listOfNotNull(request.observations?.trim()?.ifBlank { null }) + claims
        return notes.joinToString("\n").ifBlank { null }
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
        )
        // The guardian's earlier answers carry over; with none, they stay to be asked in the portal.
        submission.carryConsentsFrom(latestSubmission)

        submission.enrollments.addAll(buildEnrollments(submission, athlete, season, selections))
        return submission
    }

    private fun applyEnrollmentSideEffects(
        submission: EnrollmentSubmission,
        athlete: Athlete,
        season: Season,
        parent: Parent,
        sendConfirmationEmail: Boolean = true,
    ) {
        // Only confirmed (ACTIVE) enrollments get a team and appear in the
        // confirmation email. Waitlisted enrollments are held until a spot frees up.
        val confirmed = submission.enrollments.filter { it.status == EnrollmentStatus.ACTIVE }

        confirmed.forEach { enrollment ->
            teamService.assignAthleteToDefaultTeam(
                activityId = enrollment.activity.id!!,
                athleteId = athlete.id!!,
            )
        }
        if (confirmed.isNotEmpty()) eventPublisher.publishEvent(EnrollmentsActivatedEvent(confirmed.map { it.id!! }))

        if (sendConfirmationEmail) sendConfirmationEmail(submission, athlete, parent, season.name)
    }

    /** One email for the whole submission: confirmed, a mix with the waiting list, or only the waiting list. */
    private fun sendConfirmationEmail(
        submission: EnrollmentSubmission,
        athlete: Athlete,
        parent: Parent,
        season: String,
    ) {
        val confirmed = submission.enrollments.filter { it.status == EnrollmentStatus.ACTIVE }
            .map { it.emailLabel(null) }
        val waitlisted = submission.enrollments.filter { it.status == EnrollmentStatus.WAITLISTED }
            .map { it.emailLabel(waitlistRankOf(it)) }
        when {
            waitlisted.isEmpty() && confirmed.isNotEmpty() ->
                emailService.sendEnrollmentConfirmation(parent, athlete.name, confirmed, season)
            confirmed.isEmpty() && waitlisted.isNotEmpty() ->
                emailService.sendWaitlistReceived(parent, athlete.name, waitlisted, season)
            confirmed.isNotEmpty() ->
                emailService.sendEnrollmentWithWaitlist(parent, athlete.name, confirmed, waitlisted, season)
        }
    }

    private fun buildResponse(
        submission: EnrollmentSubmission,
        athlete: Athlete,
        parent: Parent,
        uploadableEntities: Set<UUID> = emptySet(),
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

        val calendarLinks = submission.enrollments
            .filter { it.status == EnrollmentStatus.ACTIVE }
            .mapNotNull { enrollment ->
                enrollment.activity.googleCalendarLink?.let { link ->
                    CalendarLinkDto(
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
            calendarLinks = calendarLinks,
            enrollments = submission.enrollments
                .filter { it.status == EnrollmentStatus.ACTIVE || it.status == EnrollmentStatus.WAITLISTED }
                .map {
                    EnrollmentOutcomeDto(
                        sport = it.activity.sport,
                        level = it.activity.level,
                        status = it.status.name,
                        waitlistPosition = waitlistRankOf(it),
                    )
                },
            uploadToken = uploadableEntities.takeIf { it.isNotEmpty() }?.let(uploadGrantService::issue),
        )
    }

    /** Links the athlete as a sibling of the parent's other athletes. */
    private fun autoLinkSiblings(athlete: Athlete, parent: Parent) {
        val existingSiblings = athleteRepository.findByParentId(parent.id!!)
            .filter { it.id != athlete.id }

        if (existingSiblings.isEmpty()) return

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
                id = doc.id,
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
            idDocumentType = athlete.idDocumentType,
            ccValidity = athlete.ccValidity,
            address = athlete.address,
            zipCode = athlete.zipCode,
            city = athlete.city,
            phone = athlete.phone,
            height = athlete.height,
            weight = athlete.weight,
            caldinhasStudent = athlete.isCaldinhasStudent,
            educatorChild = athlete.isEducatorChild,
            parent = ParentRenewalResponse(
                name = parent.name,
                email = parent.email,
                phone = parent.phone,
                nif = parent.nif,
                cc = parent.cc,
                idDocumentType = parent.idDocumentType,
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
        /** Matches enrollment_submissions.idempotency_key. */
        const val IDEMPOTENCY_KEY_LENGTH = 64
    }
}
