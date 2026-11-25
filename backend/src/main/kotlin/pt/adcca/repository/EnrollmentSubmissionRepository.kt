package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.EnrollmentSubmission

interface EnrollmentSubmissionRepository : JpaRepository<EnrollmentSubmission, UUID> {
    fun findByIdempotencyKey(idempotencyKey: String): EnrollmentSubmission?

    fun findByAthleteId(athleteId: UUID): List<EnrollmentSubmission>
    fun findByAthleteIdIn(athleteIds: Collection<UUID>): List<EnrollmentSubmission>
    fun findByParentId(parentId: UUID): List<EnrollmentSubmission>
    fun findBySeason(season: String): List<EnrollmentSubmission>
}
