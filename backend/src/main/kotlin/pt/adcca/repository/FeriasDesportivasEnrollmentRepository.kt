package pt.adcca.repository

import jakarta.persistence.LockModeType
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Lock
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.FeriasDesportivasEnrollment
import pt.adcca.model.FeriasDesportivasEnrollmentStatus

interface FeriasDesportivasEnrollmentRepository : JpaRepository<FeriasDesportivasEnrollment, UUID> {
    fun findByEditionId(editionId: UUID): List<FeriasDesportivasEnrollment>
    fun findByParentId(parentId: UUID): List<FeriasDesportivasEnrollment>
    fun findByEditionIdAndParentId(editionId: UUID, parentId: UUID): List<FeriasDesportivasEnrollment>
    fun findByAthleteId(athleteId: UUID): List<FeriasDesportivasEnrollment>
    fun findByParentIdAndBillingMonth(parentId: UUID, billingMonth: String): List<FeriasDesportivasEnrollment>
    fun countByEditionId(editionId: UUID): Long
    fun findBySiblingClaimStatus(status: pt.adcca.model.SiblingClaimStatus): List<FeriasDesportivasEnrollment>
    fun findBySiblingGroupId(groupId: UUID): List<FeriasDesportivasEnrollment>
    fun findByEducatorClaimStatus(status: pt.adcca.model.EducatorClaimStatus): List<FeriasDesportivasEnrollment>

    /** Locks the booking so two changes to it are billed one after the other. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT e FROM FeriasDesportivasEnrollment e WHERE e.id = :id")
    fun findByIdForUpdate(id: UUID): FeriasDesportivasEnrollment?

    /** Confirmed = not on the waiting list and not cancelled — used for capacity checks. */
    fun countByEditionIdAndWaitlistedFalseAndStatusNot(
        editionId: UUID,
        status: FeriasDesportivasEnrollmentStatus,
    ): Long

    /** Waitlisted enrollments for an edition, oldest first — used for FIFO promotion. */
    fun findByEditionIdAndWaitlistedTrueOrderByCreatedAtAsc(editionId: UUID): List<FeriasDesportivasEnrollment>
}
