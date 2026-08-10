package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.ScheduleSlot
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.SeasonRepository
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID

@Service
class ActivityService(
    private val activityRepository: ActivityRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val seasonRepository: SeasonRepository,
    private val coachRepository: CoachRepository,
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
        whatsappGroupLink: String? = null,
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
            whatsappGroupLink = whatsappGroupLink,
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
        whatsappGroupLink: String? = null,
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
        activity.whatsappGroupLink = whatsappGroupLink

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
}

sealed class DeleteActivityResult {
    data object Deleted : DeleteActivityResult()
    data class HasEnrollments(val count: Int) : DeleteActivityResult()
}
