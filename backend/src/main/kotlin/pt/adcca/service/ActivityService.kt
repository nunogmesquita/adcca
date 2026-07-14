package pt.adcca.service

import org.springframework.stereotype.Service
import pt.adcca.controller.EnrollmentSubmissionAdminResponse
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import java.util.UUID

@Service
class ActivityService(
    private val activityRepository: ActivityRepository,
    private val enrollmentSubmissionRepository: EnrollmentSubmissionRepository,
) {

    fun getActivitiesBySeason(season: String): List<Activity> {
        return activityRepository.findBySeason(season)
    }

    fun getActivityById(id: UUID): Activity {
        return activityRepository.findByIdWithLevel(id)
            ?: throw NotFoundException("Atividade não encontrada: $id")
    }

    fun getEnrollmentsBySeason(season: String): List<EnrollmentSubmissionAdminResponse> {
        return enrollmentSubmissionRepository.findBySeason(season).map { submission ->
            EnrollmentSubmissionAdminResponse(
                id = submission.id.toString(),
                athleteName = submission.athlete.name,
                parentName = submission.parent.name,
                parentEmail = submission.parent.email,
                season = submission.season,
                activityCodes = submission.enrollments.map { it.activity.code },
                hasSibling = submission.hasSibling,
                isCoachChild = submission.isCoachChild,
                createdAt = submission.createdAt.toString(),
            )
        }
    }
}
