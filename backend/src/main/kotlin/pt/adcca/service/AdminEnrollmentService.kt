package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AdminAthleteRequest
import pt.adcca.controller.dto.AthleteAdminResponse
import pt.adcca.controller.dto.CreateAdminEnrollmentRequest
import pt.adcca.controller.dto.EnrollmentSelectionAdmin
import pt.adcca.controller.dto.EnrollmentSubmissionAdminResponse
import pt.adcca.controller.dto.UpdateAdminEnrollmentRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.config.GoogleCalendarProperties
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SportRepository
import java.util.UUID

@Service
class AdminEnrollmentService(
    private val enrollmentSubmissionRepository: EnrollmentSubmissionRepository,
    private val activityRepository: ActivityRepository,
    private val athleteRepository: AthleteRepository,
    private val parentRepository: ParentRepository,
    private val sportRepository: SportRepository,
    private val parentService: ParentService,
    private val teamService: TeamService,
    private val googleCalendarService: GoogleCalendarService,
    private val googleCalendarProperties: GoogleCalendarProperties,
    private val settingsRepository: pt.adcca.repository.AssociationSettingsRepository,
    private val enrollmentRepository: pt.adcca.repository.EnrollmentRepository,
    private val seasonRepository: pt.adcca.repository.SeasonRepository,
    private val capacityHelper: CapacityHelper,
    private val waitlistPromotionService: WaitlistPromotionService,
) {

    @Transactional(readOnly = true)
    fun getEnrollmentsBySeason(season: String): List<EnrollmentSubmissionAdminResponse> {
        return enrollmentSubmissionRepository.findBySeason(season).map { mapToAdminResponse(it) }
    }

    @Transactional
    fun createAdminEnrollment(
        season: String,
        request: CreateAdminEnrollmentRequest,
    ): EnrollmentSubmissionAdminResponse {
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
        val athlete = createAthleteForAdmin(
            request = request.athlete,
            parent = parent,
        )

        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = season,
            hasSibling = request.hasSibling,
            isCoachChild = request.isCoachChild,
            consentCancel = true,
            consentData = true,
            consentImage = null,
            observations = request.observations?.trim()?.ifBlank { null },
        )

        val enrollments = request.selections.map { sel ->
            if (!sportRepository.existsById(sel.sport)) {
                throw BadRequestException(Messages.SPORT_INVALID.format(sel.sport))
            }
            buildEnrollment(submission, athlete, sel.sport, sel.level, season)
        }
        submission.enrollments.addAll(enrollments)

        val saved = enrollmentSubmissionRepository.save(submission)

        // Auto-assign athlete to default team for each confirmed activity (waitlisted are held)
        saved.enrollments
            .filter { it.status == EnrollmentStatus.ACTIVE }
            .forEach { enrollment ->
                teamService.assignAthleteToDefaultTeam(
                    activityId = enrollment.activity.id!!,
                    athleteId = athlete.id!!,
                )
            }

        return mapToAdminResponse(saved)
    }

    @Transactional
    fun updateAdminEnrollment(
        submissionId: UUID,
        request: UpdateAdminEnrollmentRequest,
    ): EnrollmentSubmissionAdminResponse {
        val submission = enrollmentSubmissionRepository.findById(submissionId)
            .orElseThrow { NotFoundException(Messages.ENROLLMENT_NOT_FOUND.format(submissionId)) }

        // Update athlete
        val athlete = submission.athlete
        athlete.name = request.athlete.name.trim()
        athlete.birthDate = request.athlete.birthDate
        athlete.gender = Gender.valueOf(request.athlete.gender)
        athlete.schoolYear = request.athlete.schoolYear
        athlete.nif = request.athlete.nif?.ifBlank { null }
        athlete.cc = request.athlete.cc?.ifBlank { null }
        athlete.niss = request.athlete.niss?.ifBlank { null }
        athlete.healthNumber = request.athlete.healthNumber?.ifBlank { null }
        athlete.address = request.athlete.address?.trim()?.ifBlank { null }
        athlete.zipCode = request.athlete.zipCode?.trim()?.ifBlank { null }
        athlete.city = request.athlete.city?.trim()?.ifBlank { null }
        athlete.phone = request.athlete.phone?.ifBlank { null }
        athlete.height = request.athlete.height
        athlete.weight = request.athlete.weight
        athlete.isCaldinhasStudent = request.athlete.isCaldinhasStudent
        athleteRepository.save(athlete)

        // Update parent
        val parent = submission.parent
        parent.name = request.parent.name.trim()
        parent.email = request.parent.email.trim().lowercase()
        parent.phone = request.parent.phone
        parent.nif = request.parent.nif?.ifBlank { null }
        parent.cc = request.parent.cc?.ifBlank { null }
        parent.ccValidity = request.parent.ccValidity
        parent.relation = ParentRelation.valueOf(request.parent.relation)
        parent.whatsAppConsent = request.parent.whatsAppConsent
        parentRepository.save(parent)

        // Update submission fields
        submission.hasSibling = request.hasSibling
        submission.isCoachChild = request.isCoachChild
        submission.observations = request.observations?.trim()?.ifBlank { null }

        // Replace enrollments. Preserve the status of selections the athlete already had so an
        // edit never re-runs a capacity check against the athlete's own existing seat (which would
        // still be counted before the transaction flushes). Only genuinely new selections get a
        // fresh capacity decision.
        val priorStatusBySelection = submission.enrollments.associate {
            (it.activity.sport to it.activity.level) to it.status
        }
        submission.enrollments.clear()
        val newEnrollments = request.selections.map { sel ->
            val priorStatus = priorStatusBySelection[sel.sport to sel.level]
            if (priorStatus != null) {
                buildEnrollmentWithStatus(submission, athlete, sel.sport, sel.level, submission.season, priorStatus)
            } else {
                buildEnrollment(submission, athlete, sel.sport, sel.level, submission.season)
            }
        }
        submission.enrollments.addAll(newEnrollments)

        val saved = enrollmentSubmissionRepository.save(submission)
        return mapToAdminResponse(saved)
    }

    @Transactional
    fun cancelEnrollment(enrollmentId: UUID) {
        val enrollment = enrollmentRepository.findById(enrollmentId)
            .orElseThrow { NotFoundException(Messages.ENROLLMENT_NOT_FOUND.format(enrollmentId)) }

        if (enrollment.status == EnrollmentStatus.CANCELLED) {
            throw BadRequestException(Messages.ENROLLMENT_ALREADY_CANCELLED)
        }

        // Cancelling a confirmed enrollment frees a spot; cancelling a waitlisted one does not.
        val freedConfirmedSpot = enrollment.status == EnrollmentStatus.ACTIVE
        val activityId = enrollment.activity.id!!

        enrollment.status = EnrollmentStatus.CANCELLED
        enrollmentRepository.save(enrollment)

        // Revoke calendar access if configured
        val settings = settingsRepository.findById(1L).orElse(null)
        if (settings?.revokeCalendarOnCancel == true) {
            revokeCalendarsForEnrollment(enrollment)
        }

        // A freed confirmed spot may allow the next waitlisted athlete(s) to be promoted.
        if (freedConfirmedSpot) {
            waitlistPromotionService.promoteForActivity(activityId)
        }
    }

    @Suppress("TooGenericExceptionCaught")
    private fun revokeCalendarsForEnrollment(enrollment: Enrollment) {
        try {
            val parentEmail = enrollment.submission.parent.email
            val activity = enrollment.activity

            // Revoke team calendar for calendar sports
            if (activity.sport in googleCalendarProperties.calendarSports) {
                val team = teamService.getOrCreateDefaultTeam(activity.id!!)
                team.googleCalendarId?.let { calId ->
                    googleCalendarService.revokeAccess(calId, parentEmail)
                }
            }

            // Revoke season calendar only if parent has no other active enrollments
            val parentId = enrollment.submission.parent.id!!
            val otherActive = enrollmentRepository.findAll()
                .filter { it.submission.parent.id == parentId }
                .filter { it.id != enrollment.id }
                .any { it.status == EnrollmentStatus.ACTIVE }

            if (!otherActive) {
                val season = seasonRepository.findByName(activity.season).orElse(null)
                season?.googleCalendarId?.let { calId ->
                    googleCalendarService.revokeAccess(calId, parentEmail)
                }
            }
        } catch (e: Exception) {
            // Fire-and-forget: never fail cancellation due to calendar revocation
            org.slf4j.LoggerFactory.getLogger(AdminEnrollmentService::class.java)
                .error("Failed to revoke calendars on enrollment cancellation: {}", e.message)
        }
    }

    @Transactional
    fun deleteAdminEnrollment(submissionId: UUID) {
        val submission = enrollmentSubmissionRepository.findById(submissionId)
            .orElseThrow { NotFoundException(Messages.ENROLLMENT_NOT_FOUND.format(submissionId)) }
        enrollmentSubmissionRepository.delete(submission)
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
        return Enrollment(
            submission = submission,
            athlete = athlete,
            activity = activity,
            status = resolveEnrollmentStatus(activity),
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
            status = status,
        )
    }

    /**
     * Resolves the status for a new enrollment based on the activity's capacity configuration:
     * ACTIVE when there is room, WAITLISTED when full with a waiting list, or throws when full
     * without a waiting list.
     */
    private fun resolveEnrollmentStatus(activity: pt.adcca.model.Activity): EnrollmentStatus {
        val confirmed = enrollmentRepository.countByActivityIdAndStatus(activity.id!!, EnrollmentStatus.ACTIVE)
        return when (capacityHelper.decide(confirmed, activity.maxAthletes, activity.waitlistEnabled)) {
            CapacityDecision.ALLOW -> EnrollmentStatus.ACTIVE
            CapacityDecision.WAITLIST -> EnrollmentStatus.WAITLISTED
            CapacityDecision.BLOCK -> throw BadRequestException(
                Messages.ACTIVITY_FULL.format(activity.sport, activity.level),
            )
        }
    }

    private fun createAthleteForAdmin(request: AdminAthleteRequest, parent: Parent): Athlete {
        val athlete = AthleteFactory.create(
            name = request.name,
            birthDate = request.birthDate,
            gender = request.gender,
            schoolYear = request.schoolYear,
            nif = request.nif,
            cc = request.cc,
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
                niss = athlete.niss,
                healthNumber = athlete.healthNumber,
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
                )
            },
            hasSibling = submission.hasSibling,
            isCoachChild = submission.isCoachChild,
            createdAt = submission.createdAt.toString(),
        )
    }
}
