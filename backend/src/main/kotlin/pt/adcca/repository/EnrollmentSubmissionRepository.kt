package pt.adcca.repository

import java.time.Instant
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.EnrollmentSubmission

interface EnrollmentSubmissionRepository : JpaRepository<EnrollmentSubmission, UUID> {
    fun findByIdempotencyKey(idempotencyKey: String): EnrollmentSubmission?

    fun findByAthleteId(athleteId: UUID): List<EnrollmentSubmission>
    fun findBySeason(season: String): List<EnrollmentSubmission>
}

/** The athlete's latest submission: the one whose consents count for the next. */
fun EnrollmentSubmissionRepository.findLatestOf(athleteId: UUID): EnrollmentSubmission? =
    findByAthleteId(athleteId).maxByOrNull { it.createdAt ?: Instant.EPOCH }
