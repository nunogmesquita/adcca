package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.ColoniaEnrollment
import pt.adcca.model.ColoniaEnrollmentStatus

interface ColoniaEnrollmentRepository : JpaRepository<ColoniaEnrollment, UUID> {
    fun findByEditionId(editionId: UUID): List<ColoniaEnrollment>
    fun findByParentId(parentId: UUID): List<ColoniaEnrollment>
    fun findByParentIdAndBillingMonth(parentId: UUID, billingMonth: String): List<ColoniaEnrollment>
    fun countByEditionId(editionId: UUID): Long

    /** Confirmed = not on the waiting list and not cancelled — used for capacity checks. */
    fun countByEditionIdAndWaitlistedFalseAndStatusNot(
        editionId: UUID,
        status: ColoniaEnrollmentStatus,
    ): Long

    /** Waitlisted enrollments for an edition, oldest first — used for FIFO promotion. */
    fun findByEditionIdAndWaitlistedTrueOrderByCreatedAtAsc(editionId: UUID): List<ColoniaEnrollment>
}
