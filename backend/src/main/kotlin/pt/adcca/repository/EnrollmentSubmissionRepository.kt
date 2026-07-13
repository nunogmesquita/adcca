package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.EnrollmentSubmission
import java.util.UUID

interface EnrollmentSubmissionRepository : JpaRepository<EnrollmentSubmission, UUID> {
    fun findByAthleteId(athleteId: UUID): List<EnrollmentSubmission>
    fun findByParentId(parentId: UUID): List<EnrollmentSubmission>
    fun findBySeason(season: String): List<EnrollmentSubmission>
}
