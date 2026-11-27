package pt.adcca.repository

import java.time.Instant
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.FeriasOffer
import pt.adcca.model.FeriasOfferStatus

interface FeriasOfferRepository : JpaRepository<FeriasOffer, UUID> {
    fun findByWaitlistedEnrollmentEditionIdAndStatus(editionId: UUID, status: FeriasOfferStatus): List<FeriasOffer>
    fun findByWaitlistedEnrollmentIdAndStatus(enrollmentId: UUID, status: FeriasOfferStatus): List<FeriasOffer>
    fun findByStatusAndExpiresAtBefore(status: FeriasOfferStatus, now: Instant): List<FeriasOffer>
}
