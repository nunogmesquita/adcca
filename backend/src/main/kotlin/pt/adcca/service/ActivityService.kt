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
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.ScheduleSlot
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.SportRepository
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID

@Service
class ActivityService(
    private val activityRepository: ActivityRepository,
    private val enrollmentSubmissionRepository: EnrollmentSubmissionRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val seasonRepository: SeasonRepository,
    private val coachRepository: CoachRepository,
    private val parentRepository: ParentRepository,
    private val athleteRepository: AthleteRepository,
    private val sportRepository: SportRepository,
    private val parentService: ParentService,
    private val teamService: TeamService,
) {

    fun getActivitiesBySeason(season: String): List<Activity> {
        return activityRepository.findBySeason(season)
    }

    fun getActivitiesForActiveSeason(): List<Activity> {
        val activeSeason = seasonRepository.findByIsActiveTrue()
            .orElseThrow { NotFoundException(Messages.SEASON_NO_ACTIVE) }
        return activityRepository.findBySeason(activeSeason.name)
    }

    fun getActivityById(id: UUID): Activity {
        return activityRepository.findByIdWithLevel(id)
            ?: throw NotFoundException(Messages.ACTIVITY_NOT_FOUND.format(id))
    }

    @Transactional
    fun createActivity(
        season: String,
        sport: String,
        level: String,
        schedule: List<pt.adcca.model.ScheduleSlot>,
        coachId: UUID?,
        price: BigDecimal,
        location: String,
        program: String,
        birthYears: List<Int>,
        schoolYears: List<String>,
        startDate: LocalDate?,
        note: String?,
        insuranceFee: BigDecimal?,
        annualEnrollmentFee: BigDecimal?,
    ): Activity {
        val activity = Activity(
            sport = sport,
            level = level,
            season = season,
            schedule = schedule,
            coach = coachId?.let { coachRepository.findById(it).orElse(null) },
            price = price,
            location = location,
            program = program,
            birthYears = birthYears,
            schoolYears = schoolYears,
            startDate = startDate,
            note = note,
            insuranceFee = insuranceFee,
            annualEnrollmentFee = annualEnrollmentFee,
        )
        val saved = activityRepository.save(activity)

        // Auto-create default team named after the level
        teamService.getOrCreateDefaultTeam(saved.id!!)

        return saved
    }

    @Transactional
    fun updateActivity(
        id: UUID,
        level: String,
        schedule: List<ScheduleSlot>,
        coachId: UUID?,
        price: BigDecimal,
        location: String,
        program: String,
        birthYears: List<Int>,
        schoolYears: List<String>,
        startDate: LocalDate?,
        note: String?,
        insuranceFee: BigDecimal?,
        annualEnrollmentFee: BigDecimal?,
    ): Activity {
        val activity = activityRepository.findByIdWithLevel(id)
            ?: throw NotFoundException(Messages.ACTIVITY_NOT_FOUND.format(id))

        activity.level = level
        activity.schedule = schedule
        activity.coach = coachId?.let { coachRepository.findById(it).orElse(null) }
        activity.price = price
        activity.location = location
        activity.program = program
        activity.birthYears = birthYears
        activity.schoolYears = schoolYears
        activity.startDate = startDate
        activity.note = note
        activity.insuranceFee = insuranceFee
        activity.annualEnrollmentFee = annualEnrollmentFee

        return activityRepository.save(activity)
    }

    @Transactional
    fun deleteActivity(id: UUID): DeleteActivityResult {
        val activity = activityRepository.findByIdWithLevel(id)
            ?: throw NotFoundException(Messages.ACTIVITY_NOT_FOUND.format(id))

        val enrollmentCount = enrollmentRepository.findByActivityId(id).size

        if (enrollmentCount > 0) {
            return DeleteActivityResult.HasEnrollments(enrollmentCount)
        }

        activityRepository.delete(activity)
        return DeleteActivityResult.Deleted
    }

    @Transactional
    fun forceDeleteActivity(id: UUID) {
        val activity = activityRepository.findByIdWithLevel(id)
            ?: throw NotFoundException(Messages.ACTIVITY_NOT_FOUND.format(id))

        // Delete related enrollments first
        val enrollments = enrollmentRepository.findByActivityId(id)
        enrollmentRepository.deleteAll(enrollments)
        activityRepository.delete(activity)
    }

    @Transactional
    fun deleteActivitiesBySport(sport: String) {
        val activities = activityRepository.findAll().filter { it.sport == sport }
        for (activity in activities) {
            val enrollments = enrollmentRepository.findByActivityId(activity.id!!)
            enrollmentRepository.deleteAll(enrollments)
        }
        activityRepository.deleteAll(activities)
    }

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

        // Auto-assign athlete to default team for each activity
        saved.enrollments.forEach { enrollment ->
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

        // Replace enrollments
        submission.enrollments.clear()
        val newEnrollments = request.selections.map { sel ->
            buildEnrollment(submission, athlete, sel.sport, sel.level, submission.season)
        }
        submission.enrollments.addAll(newEnrollments)

        val saved = enrollmentSubmissionRepository.save(submission)
        return mapToAdminResponse(saved)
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
        )
    }

    private fun createAthleteForAdmin(request: AdminAthleteRequest, parent: Parent): Athlete {
        val athlete = Athlete(
            name = request.name.trim(),
            birthDate = request.birthDate,
            gender = Gender.valueOf(request.gender),
            schoolYear = request.schoolYear,
            nif = request.nif?.ifBlank { null },
            cc = request.cc?.ifBlank { null },
            niss = request.niss?.ifBlank { null },
            healthNumber = request.healthNumber?.ifBlank { null },
            address = request.address?.trim()?.ifBlank { null },
            zipCode = request.zipCode?.trim()?.ifBlank { null },
            city = request.city?.trim()?.ifBlank { null },
            phone = request.phone?.ifBlank { null },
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

sealed class DeleteActivityResult {
    data object Deleted : DeleteActivityResult()
    data class HasEnrollments(val count: Int) : DeleteActivityResult()
}
