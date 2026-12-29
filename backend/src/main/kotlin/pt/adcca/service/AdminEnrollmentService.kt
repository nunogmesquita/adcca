package pt.adcca.service

import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AdminParentRequest
import pt.adcca.controller.dto.AthleteAdminResponse
import pt.adcca.controller.dto.CreateAdminEnrollmentRequest
import pt.adcca.controller.dto.EnrollmentSelectionAdmin
import pt.adcca.controller.dto.EnrollmentSubmissionAdminResponse
import pt.adcca.controller.dto.UpdateAdminEnrollmentRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Athlete
import pt.adcca.model.ConsentSource
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.ParentChangeActor
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SportRepository
import pt.adcca.service.familychanges.FamilyChangeLogService
import pt.adcca.service.familychanges.FamilyFields
import pt.adcca.service.familychanges.SubmissionSnapshot
import pt.adcca.service.identity.setIdDocument
import pt.adcca.service.identity.toIdentity

@Service
@Suppress("LongParameterList")
class AdminEnrollmentService(
    private val enrollmentSubmissionRepository: EnrollmentSubmissionRepository,
    private val activityRepository: ActivityRepository,
    private val athleteRepository: AthleteRepository,
    private val parentRepository: ParentRepository,
    private val sportRepository: SportRepository,
    private val parentService: ParentService,
    private val teamService: TeamService,
    private val enrollmentRepository: pt.adcca.repository.EnrollmentRepository,
    private val enrollmentStatusResolver: EnrollmentStatusResolver,
    private val enrollmentCancellationService: EnrollmentCancellationService,
    private val emailService: EmailService,
    private val athleteArchivingService: AthleteArchivingService,
    private val invoiceAdjustmentService: InvoiceAdjustmentService,
    private val enrollmentDeletionCleanup: EnrollmentDeletionCleanup,
    private val eventPublisher: org.springframework.context.ApplicationEventPublisher,
    private val duplicateCheck: pt.adcca.service.identity.DuplicateCheck,
    private val measurementService: AthleteMeasurementService,
    private val coachChildRule: CoachChildRule,
    private val familyChangeLog: FamilyChangeLogService,
    private val coachFamilyService: CoachFamilyService,
    private val clock: Clock,
) {

    @Transactional(readOnly = true)
    fun getEnrollmentsBySeason(season: String): List<EnrollmentSubmissionAdminResponse> {
        return enrollmentSubmissionRepository.findBySeason(season).map { mapToAdminResponse(it) }
    }

    /** Only the latest submission counts, so a new activity keeps what the guardian already answered. */
    private fun latestSubmission(athlete: Athlete): EnrollmentSubmission? =
        enrollmentSubmissionRepository.findByAthleteId(athlete.id!!).maxByOrNull { it.createdAt ?: Instant.EPOCH }

    private fun adminSubmission(
        athlete: Athlete,
        parent: Parent,
        season: String,
        request: CreateAdminEnrollmentRequest,
        latest: EnrollmentSubmission?,
    ) = EnrollmentSubmission(
        athlete = athlete,
        parent = parent,
        season = season,
        observations = request.observations?.trim()?.ifBlank { null },
    ).also { submission ->
        // The club enrols only with the cancellation and data consents in hand, so they are recorded as
        // given (PAPER: taken by the club, not on a form). Image use is the admin's tick: a refusal
        // stays refused, an earlier yes stays, and with neither it stays unasked.
        val image = when {
            athlete.imageConsent == false || latest?.consentImage == false -> false
            request.imageConsent || athlete.imageConsent == true || latest?.consentImage == true -> true
            else -> null
        }
        submission.recordConsents(cancel = true, data = true, image = image, source = ConsentSource.PAPER)
        if (image == true) athlete.imageConsent = true
    }

    @Transactional
    fun createAdminEnrollment(
        season: String,
        request: CreateAdminEnrollmentRequest,
    ): EnrollmentSubmissionAdminResponse {
        val existing = request.athleteId?.let { id ->
            athleteRepository.findById(id).orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(id)) }
        }
        val parent = existing?.parent ?: guardianOf(request.parent)
        val athlete = if (existing != null) {
            // An existing athlete gets the new activities only: no second record, nothing to dedupe.
            requireNotAlreadyEnrolled(existing, season, request.selections)
            existing
        } else {
            athleteRepository.save(AthleteFactory.create(request = request.athlete, parent = parent)).also {
                measurementService.reconcile(it)
                duplicateCheck.afterCommit(it.id!!)
            }
        }

        // The coach link decides the coach-child discount; the form's own tick decides nothing.
        request.coachId?.let { coachFamilyService.link(it, athlete.id!!) }
        val submission = adminSubmission(athlete, parent, season, request, existing?.let { latestSubmission(it) })

        val enrollments = request.selections.map { sel ->
            if (!sportRepository.existsById(sel.sport)) {
                throw BadRequestException(Messages.SPORT_INVALID.format(sel.sport))
            }
            buildEnrollment(submission, athlete, sel.sport, sel.level, season)
        }
        submission.enrollments.addAll(enrollments)
        submission.snapshot = SubmissionSnapshot.of(submission)

        val saved = enrollmentSubmissionRepository.save(submission)

        // Auto-assign athlete to default team for each confirmed activity (waitlisted are held)
        val confirmed = saved.enrollments.filter { it.status == EnrollmentStatus.ACTIVE }
        confirmed.forEach { enrollment ->
            teamService.assignAthleteToDefaultTeam(
                activityId = enrollment.activity.id!!,
                athleteId = athlete.id!!,
            )
        }
        if (confirmed.isNotEmpty()) eventPublisher.publishEvent(EnrollmentsActivatedEvent(confirmed.map { it.id!! }))

        // Notify parent of the added activities (suppressed internally when empty).
        emailService.sendEnrollmentChanges(
            parent,
            athlete.name,
            saved.enrollments.map { it.emailLabel(null) },
            emptyList(),
            season,
        )

        return mapToAdminResponse(saved)
    }

    /**
     * The guardian of a new athlete. One already on file (same email) takes what was typed and keeps the
     * rest: a field left blank or a consent left unticked changes nothing.
     */
    private fun guardianOf(typed: AdminParentRequest): Parent {
        val onFile = parentRepository.findByEmailIncludingDeleted(typed.email.trim().lowercase()).orElse(null)
        val before = onFile?.let { FamilyFields.of(it) }
        val keepsDocument = onFile != null && typed.cc.isNullOrBlank()
        val parent = parentService.findOrCreate(
            email = typed.email,
            name = typed.name,
            phone = typed.phone,
            nif = typed.nif?.ifBlank { null } ?: onFile?.nif,
            cc = if (keepsDocument) onFile.cc else typed.cc,
            ccValidity = typed.ccValidity ?: onFile?.ccValidity,
            relation = ParentRelation.valueOf(typed.relation),
            whatsAppConsent = typed.whatsAppConsent || onFile?.whatsAppConsent == true,
            idDocumentType = if (keepsDocument) onFile.idDocumentType else typed.idDocumentType,
        )
        if (before != null) {
            familyChangeLog.recordEdit(parent.id!!, null, ParentChangeActor.ADMIN, before, FamilyFields.of(parent))
        }
        return parent
    }

    private fun requireNotAlreadyEnrolled(
        athlete: Athlete,
        season: String,
        selections: List<pt.adcca.controller.dto.AdminEnrollmentSelectionRequest>,
    ) {
        val enrolled = enrollmentRepository.findActiveByAthleteIdAndSeason(athlete.id!!, season)
            .map { it.activity.sport to it.activity.level }.toSet()
        selections.firstOrNull { (it.sport to it.level) in enrolled }?.let {
            throw BadRequestException(Messages.ENROLLMENT_ACTIVITY_ALREADY_ENROLLED.format(it.sport, it.level))
        }
    }

    @Transactional
    fun updateAdminEnrollment(
        submissionId: UUID,
        request: UpdateAdminEnrollmentRequest,
    ): EnrollmentSubmissionAdminResponse {
        val submission = enrollmentSubmissionRepository.findById(submissionId)
            .orElseThrow { NotFoundException(Messages.ENROLLMENT_NOT_FOUND.format(submissionId)) }

        // Update athlete via the shared field mapper so every field (incl. ccValidity) stays in sync
        // with the public enrollment path.
        val athlete = submission.athlete
        val identityBefore = athlete.toIdentity()
        val athleteBefore = FamilyFields.of(athlete)
        athlete.applyFieldsFrom(request.athlete)
        athleteRepository.save(athlete)
        measurementService.reconcile(athlete)
        if (athlete.toIdentity() != identityBefore) duplicateCheck.afterCommit(athlete.id!!)

        familyChangeLog.recordEdit(
            athlete.parent.id!!,
            athlete.id,
            ParentChangeActor.ADMIN,
            athleteBefore,
            FamilyFields.of(athlete),
        )

        // Update parent
        val parent = submission.parent
        val parentBefore = FamilyFields.of(parent)
        parent.name = request.parent.name.trim()
        parent.email = request.parent.email.trim().lowercase()
        parent.phone = request.parent.phone
        parent.nif = request.parent.nif?.ifBlank { null }
        parent.setIdDocument(request.parent.idDocumentType, request.parent.cc)
        parent.ccValidity = request.parent.ccValidity
        parent.relation = ParentRelation.valueOf(request.parent.relation)
        parent.whatsAppConsent = request.parent.whatsAppConsent
        parentRepository.save(parent)
        familyChangeLog.recordEdit(parent.id!!, null, ParentChangeActor.ADMIN, parentBefore, FamilyFields.of(parent))

        // Update submission fields
        submission.observations = request.observations?.trim()?.ifBlank { null }

        val diff = replaceEnrollments(submission, athlete, request.selections)

        val saved = enrollmentSubmissionRepository.save(submission)

        // Bill only genuinely-added activities that resolved to ACTIVE (not pre-existing seats).
        val added = saved.enrollments
            .filter { it.status == EnrollmentStatus.ACTIVE }
            .filter { (it.activity.sport to it.activity.level) in diff.addedKeys }
        // Same as a new enrolment: an added confirmed seat joins the activity's default team.
        added.forEach {
            teamService.assignAthleteToDefaultTeam(
                activityId = it.activity.id!!,
                athleteId = athlete.id!!,
            )
        }
        if (added.isNotEmpty()) eventPublisher.publishEvent(EnrollmentsActivatedEvent(added.map { it.id!! }))

        // Notify parent of the enrollment diff, then reconcile archive state.
        emailService.sendEnrollmentChanges(
            parent,
            athlete.name,
            diff.addedLabels,
            diff.removedLabels,
            submission.season,
        )
        athleteArchivingService.syncArchiveState(athlete.id!!, submission.season)

        return mapToAdminResponse(saved)
    }

    /**
     * Replaces the submission's enrollments with [selections], preserving the status of selections
     * the athlete already had (so an edit never re-runs a capacity check against the athlete's own
     * existing seat). Returns the (addedLabels, removedLabels) diff for change notification.
     */
    private fun replaceEnrollments(
        submission: EnrollmentSubmission,
        athlete: Athlete,
        selections: List<pt.adcca.controller.dto.AdminEnrollmentSelectionRequest>,
    ): EnrollmentDiff {
        val priorStatusBySelection = submission.enrollments.associate {
            (it.activity.sport to it.activity.level) to it.status
        }
        val oldKeys = submission.enrollments.map { it.activity.sport to it.activity.level }.toSet()
        val newKeys = selections.map { it.sport to it.level }.toSet()
        val addedKeys = newKeys - oldKeys
        val addedLabels = addedKeys.map { "${it.first} - ${it.second}" }
        val removedLabels = (oldKeys - newKeys).map { "${it.first} - ${it.second}" }

        submission.enrollments.clear()
        val newEnrollments = selections.map { sel ->
            val priorStatus = priorStatusBySelection[sel.sport to sel.level]
            if (priorStatus != null) {
                buildEnrollmentWithStatus(submission, athlete, sel.sport, sel.level, submission.season, priorStatus)
            } else {
                buildEnrollment(submission, athlete, sel.sport, sel.level, submission.season)
            }
        }
        submission.enrollments.addAll(newEnrollments)
        return EnrollmentDiff(addedLabels = addedLabels, removedLabels = removedLabels, addedKeys = addedKeys)
    }

    private data class EnrollmentDiff(
        val addedLabels: List<String>,
        val removedLabels: List<String>,
        val addedKeys: Set<Pair<String, String>>,
    )

    /**
     * Cancels [enrollment] applying the admin's per-invoice decision (keep / disable / change-value /
     * credit) for every invoice that already carried its charges, and marks its billing settled. No
     * email and no archive reconciliation: callers cancelling several at once do those once.
     */
    @Transactional
    fun cancelSettled(
        enrollment: Enrollment,
        invoiceAdjustments: List<pt.adcca.controller.dto.InvoiceAdjustment>,
    ): List<pt.adcca.controller.dto.InvoiceAdjustmentResult> {
        if (enrollment.status == EnrollmentStatus.CANCELLED) {
            throw BadRequestException(Messages.ENROLLMENT_ALREADY_CANCELLED)
        }
        val adjustmentResults = invoiceAdjustmentService.applyForCancelledEnrollment(enrollment, invoiceAdjustments)

        enrollmentCancellationService.cancel(enrollment)
        // The admin has just decided what happens to the issued invoices, so nothing is left to settle.
        enrollment.billingSettledAt = clock.instant()
        enrollmentRepository.save(enrollment)
        return adjustmentResults
    }

    fun activityLabel(enrollment: Enrollment): String =
        "${enrollment.activity.sport} - ${enrollment.activity.level}"

    @Transactional
    fun deleteAdminEnrollment(submissionId: UUID) {
        val submission = enrollmentSubmissionRepository.findById(submissionId)
            .orElseThrow { NotFoundException(Messages.ENROLLMENT_NOT_FOUND.format(submissionId)) }
        enrollmentDeletionCleanup.settle(submission.enrollments.mapNotNull { it.id })
        enrollmentSubmissionRepository.delete(submission)
        enrollmentSubmissionRepository.flush()
        // The deleted enrollments may have been the athlete's last live ones (or its only ones).
        athleteArchivingService.syncArchiveState(submission.athlete.id!!, submission.season)
    }

    private fun buildEnrollment(
        submission: EnrollmentSubmission,
        athlete: Athlete,
        sport: String,
        level: String,
        season: String,
    ): Enrollment {
        val activity = activityRepository.findBySeasonAndSportAndLevel(
            season = season,
            sport = sport,
            level = level,
        ).firstOrNull()
            ?: throw BadRequestException(Messages.ACTIVITY_NOT_FOUND_FOR_SELECTION.format(sport, level, season))
        // Admins may also place an athlete one level up.
        ActivityEligibility.requireEligibleOrPlayingUp(athlete, activity)
        return Enrollment(
            submission = submission,
            athlete = athlete,
            activity = activity,
            effectiveStartDate = BillingCalendar.effectiveStartDate(activity.startDate, LocalDate.now(clock)),
            status = enrollmentStatusResolver.resolve(activity),
        )
    }

    /** Rebuilds an enrollment for an existing selection, keeping its previously resolved [status]. */
    private fun buildEnrollmentWithStatus(
        submission: EnrollmentSubmission,
        athlete: Athlete,
        sport: String,
        level: String,
        season: String,
        status: EnrollmentStatus,
    ): Enrollment {
        val activity = activityRepository.findBySeasonAndSportAndLevel(
            season = season,
            sport = sport,
            level = level,
        ).firstOrNull()
            ?: throw BadRequestException(Messages.ACTIVITY_NOT_FOUND_FOR_SELECTION.format(sport, level, season))
        return Enrollment(
            submission = submission,
            athlete = athlete,
            activity = activity,
            effectiveStartDate = BillingCalendar.effectiveStartDate(activity.startDate, LocalDate.now(clock)),
            status = status,
        )
    }

    private fun mapToAdminResponse(submission: EnrollmentSubmission): EnrollmentSubmissionAdminResponse {
        val athlete = submission.athlete
        return EnrollmentSubmissionAdminResponse(
            id = submission.id.toString(),
            athlete = AthleteAdminResponse(
                id = athlete.id.toString(),
                name = athlete.name,
                birthDate = athlete.birthDate.toString(),
                gender = athlete.gender.name,
                schoolYear = athlete.schoolYear,
                phone = athlete.phone,
                nif = athlete.nif,
                cc = athlete.cc,
                idDocumentType = athlete.idDocumentType,
                address = athlete.address,
                zipCode = athlete.zipCode,
                city = athlete.city,
                height = athlete.height,
                weight = athlete.weight,
                isCaldinhasStudent = athlete.isCaldinhasStudent,
            ),
            parentName = submission.parent.name,
            parentEmail = submission.parent.email,
            parentPhone = submission.parent.phone,
            parentNif = submission.parent.nif,
            parentCc = submission.parent.cc,
            parentIdDocumentType = submission.parent.idDocumentType,
            parentCcValidity = submission.parent.ccValidity?.toString(),
            parentRelation = submission.parent.relation.name,
            whatsAppConsent = submission.parent.whatsAppConsent,
            observations = submission.observations,
            season = submission.season,
            selections = submission.enrollments.map { enrollment ->
                EnrollmentSelectionAdmin(
                    enrollmentId = enrollment.id.toString(),
                    sport = enrollment.activity.sport,
                    level = enrollment.activity.level,
                    status = enrollment.status.name,
                )
            },
            isCoachChild = coachChildRule.applies(submission.parent),
            createdAt = submission.createdAt.toString(),
            original = submission.snapshot,
        )
    }
}
