package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.FeriasDesportivasEnrollment
import pt.adcca.model.FeriasDesportivasEnrollmentStatus

interface FeriasDesportivasEnrollmentRepository : JpaRepository<FeriasDesportivasEnrollment, UUID> {
    fun findByEditionId(editionId: UUID): List<FeriasDesportivasEnrollment>
    fun findByParentId(parentId: UUID): List<FeriasDesportivasEnrollment>
    fun findByEditionIdAndParentId(editionId: UUID, parentId: UUID): List<FeriasDesportivasEnrollment>
    fun findByAthleteId(athleteId: UUID): List<FeriasDesportivasEnrollment>
    fun findByParentIdAndBillingMonth(parentId: UUID, billingMonth: String): List<FeriasDesportivasEnrollment>
    fun countByEditionId(editionId: UUID): Long

    /** Confirmed = not on the waiting list and not cancelled — used for capacity checks. */
    fun countByEditionIdAndWaitlistedFalseAndStatusNot(
        editionId: UUID,
        status: FeriasDesportivasEnrollmentStatus,
    ): Long

    /** Waitlisted enrollments for an edition, oldest first — used for FIFO promotion. */
    fun findByEditionIdAndWaitlistedTrueOrderByCreatedAtAsc(editionId: UUID): List<FeriasDesportivasEnrollment>
}
