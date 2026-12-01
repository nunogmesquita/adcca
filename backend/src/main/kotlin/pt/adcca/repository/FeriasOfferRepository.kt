package pt.adcca.repository

import java.time.Instant
import java.util.UUID
import jakarta.persistence.LockModeType
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Lock
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.FeriasOffer
import pt.adcca.model.FeriasOfferStatus

interface FeriasOfferRepository : JpaRepository<FeriasOffer, UUID> {
    fun findByWaitlistedEnrollmentEditionIdAndStatus(editionId: UUID, status: FeriasOfferStatus): List<FeriasOffer>
    fun findByWaitlistedEnrollmentIdAndStatus(enrollmentId: UUID, status: FeriasOfferStatus): List<FeriasOffer>
    fun findByStatusAndExpiresAtBefore(status: FeriasOfferStatus, now: Instant): List<FeriasOffer>

    /** The ids of the offers past their deadline and still open. */
    @Query("SELECT o.id FROM FeriasOffer o WHERE o.status = :status AND o.expiresAt < :now")
    fun findIdsByStatusAndExpiresAtBefore(status: FeriasOfferStatus, now: Instant): List<UUID>

    /** The edition of an offer, to lock it before the offer itself. */
    @Query("SELECT o.waitlistedEnrollment.edition.id FROM FeriasOffer o WHERE o.id = :id")
    fun findEditionIdById(id: UUID): UUID?

    /** Locks the offer, so an answer and its expiry (or a double click) can't both go through. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT o FROM FeriasOffer o WHERE o.id = :id")
    fun findByIdForUpdate(id: UUID): FeriasOffer?
}
