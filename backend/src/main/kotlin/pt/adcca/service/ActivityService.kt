package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AthleteAdminResponse
import pt.adcca.controller.dto.EnrollmentSelectionAdmin
import pt.adcca.controller.dto.EnrollmentSubmissionAdminResponse
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.enums.Location
import pt.adcca.model.enums.Program
import pt.adcca.model.enums.Sport
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.LevelRepository
import pt.adcca.repository.SeasonRepository
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID

@Service
class ActivityService(
    private val activityRepository: ActivityRepository,
    private val enrollmentSubmissionRepository: EnrollmentSubmissionRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val levelRepository: LevelRepository,
    private val seasonRepository: SeasonRepository,
    private val coachRepository: CoachRepository,
) {

    fun getActivitiesBySeason(season: String): List<Activity> {
        return activityRepository.findBySeason(season)
    }

    fun getActivitiesForActiveSeason(): List<Activity> {
        val activeSeason = seasonRepository.findByIsActiveTrue()
            .orElseThrow { NotFoundException("Nenhuma época ativa definida") }
        return activityRepository.findBySeason(activeSeason.name)
    }

    fun getActivityById(id: UUID): Activity {
        return activityRepository.findByIdWithLevel(id)
            ?: throw NotFoundException("Atividade não encontrada: $id")
    }

    @Transactional
    fun createActivity(
        season: String,
        sport: Sport,
        levelId: UUID,
        schedule: List<pt.adcca.model.ScheduleSlot>,
        coachId: UUID?,
        price: BigDecimal,
        location: Location,
        program: Program,
        birthYears: List<Int>,
        schoolYears: List<String>,
        startDate: LocalDate?,
        note: String?,
    ): Activity {
        val level = levelRepository.findById(levelId)
            .orElseThrow { NotFoundException("Escalão não encontrado: $levelId") }

        val code = generateActivityCode(
            sport = sport,
            program = program,
            season = season,
        )

        val activity = Activity(
            code = code,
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
        )
        return activityRepository.save(activity)
    }

    @Transactional
    fun updateActivity(
        id: UUID,
        levelId: UUID,
        schedule: List<pt.adcca.model.ScheduleSlot>,
        coachId: UUID?,
        price: BigDecimal,
        location: Location,
        program: Program,
        birthYears: List<Int>,
        schoolYears: List<String>,
        startDate: LocalDate?,
        note: String?,
    ): Activity {
        val activity = activityRepository.findByIdWithLevel(id)
            ?: throw NotFoundException("Atividade não encontrada: $id")
        val level = levelRepository.findById(levelId)
            .orElseThrow { NotFoundException("Escalão não encontrado: $levelId") }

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

        return activityRepository.save(activity)
    }

    @Transactional
    fun deleteActivity(id: UUID): DeleteActivityResult {
        val activity = activityRepository.findByIdWithLevel(id)
            ?: throw NotFoundException("Atividade não encontrada: $id")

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
            ?: throw NotFoundException("Atividade não encontrada: $id")

        // Delete related enrollments first
        val enrollments = enrollmentRepository.findByActivityId(id)
        enrollmentRepository.deleteAll(enrollments)
        activityRepository.delete(activity)
    }

    @Transactional(readOnly = true)
    fun getEnrollmentsBySeason(season: String): List<EnrollmentSubmissionAdminResponse> {
        return enrollmentSubmissionRepository.findBySeason(season).map { submission ->
            val athlete = submission.athlete
            EnrollmentSubmissionAdminResponse(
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
                season = submission.season,
                selections = submission.enrollments.map { enrollment ->
                    EnrollmentSelectionAdmin(
                        enrollmentId = enrollment.id.toString(),
                        sport = enrollment.sport.displayName,
                        sportKey = enrollment.sport.name,
                        levelGroup = enrollment.levelGroup,
                        assignedActivityCode = enrollment.activity?.code,
                    )
                },
                hasSibling = submission.hasSibling,
                isCoachChild = submission.isCoachChild,
                createdAt = submission.createdAt.toString(),
            )
        }
    }

    @Transactional
    fun assignEnrollmentToActivity(enrollmentId: UUID, activityId: UUID) {
        val enrollment = enrollmentRepository.findById(enrollmentId)
            .orElseThrow { NotFoundException("Inscrição não encontrada: $enrollmentId") }
        val activity = activityRepository.findByIdWithLevel(activityId)
            ?: throw NotFoundException("Atividade não encontrada: $activityId")

        enrollment.activity = activity
        enrollmentRepository.save(enrollment)
    }

    fun generateActivityCode(sport: Sport, program: Program, season: String): String {
        val prefix = if (program == Program.HOOPI) {
            "H-${sport.codePrefix}"
        } else {
            sport.codePrefix
        }

        val existingCodes = activityRepository.findBySeason(season)
            .map { it.code }
            .filter { it.startsWith(prefix) }

        val maxNumber = existingCodes.mapNotNull { code ->
            code.removePrefix(prefix).toIntOrNull()
        }.maxOrNull() ?: 0

        return "$prefix${maxNumber + 1}"
    }
}

sealed class DeleteActivityResult {
    data object Deleted : DeleteActivityResult()
    data class HasEnrollments(val count: Int) : DeleteActivityResult()
}
