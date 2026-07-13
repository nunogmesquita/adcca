package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.Enrollment
import java.util.UUID

interface EnrollmentRepository : JpaRepository<Enrollment, UUID> {
    fun findByAthleteId(athleteId: UUID): List<Enrollment>
    fun findByActivityId(activityId: UUID): List<Enrollment>
    fun findBySubmissionId(submissionId: UUID): List<Enrollment>
}
