package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.ColoniasEnrollment
import pt.adcca.model.ColoniasEnrollmentStatus

interface ColoniasEnrollmentRepository : JpaRepository<ColoniasEnrollment, UUID> {
    fun findByEditionId(editionId: UUID): List<ColoniasEnrollment>
    fun findByParentId(parentId: UUID): List<ColoniasEnrollment>
    fun findByEditionIdAndParentId(editionId: UUID, parentId: UUID): List<ColoniasEnrollment>
    fun findByAthleteId(athleteId: UUID): List<ColoniasEnrollment>
    fun findByParentIdAndBillingMonth(parentId: UUID, billingMonth: String): List<ColoniasEnrollment>
    fun countByEditionId(editionId: UUID): Long

    /** Confirmed = not on the waiting list and not cancelled — used for capacity checks. */
    fun countByEditionIdAndWaitlistedFalseAndStatusNot(
        editionId: UUID,
        status: ColoniasEnrollmentStatus,
    ): Long

    /** Waitlisted enrollments for an edition, oldest first — used for FIFO promotion. */
    fun findByEditionIdAndWaitlistedTrueOrderByCreatedAtAsc(editionId: UUID): List<ColoniasEnrollment>
}
