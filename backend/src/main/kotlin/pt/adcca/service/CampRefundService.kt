package pt.adcca.service

import java.time.Clock
import java.util.UUID
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.BusinessTime
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.CampRefund
import pt.adcca.repository.CampRefundRepository

/** Which summer camp a refund is for. */
enum class CampKind { FERIAS, COLONIAS }

/** A camp refund as the admin sees it: the place it is for, whichever camp. */
data class CampRefundView(
    val refund: CampRefund,
    val kind: CampKind,
    val enrollmentId: UUID,
    val childName: String,
    val parentName: String,
    val editionId: UUID,
    val editionName: String,
)

/** Money the club owes back for Férias bookings and Colónias places, refunded by hand. */
@Service
class CampRefundService(
    private val refundRepository: CampRefundRepository,
    private val clock: Clock = Clock.system(BusinessTime.ZONE_ID),
) {

    private val log = LoggerFactory.getLogger(CampRefundService::class.java)

    /** Refunds still to make, oldest first; only [kind]'s and [editionId]'s when given. */
    @Transactional(readOnly = true)
    fun pending(kind: CampKind? = null, editionId: UUID? = null): List<CampRefundView> =
        refundRepository.findByRefundedAtIsNullOrderByCreatedAtAsc()
            .map(::view)
            .filter { (kind == null || it.kind == kind) && (editionId == null || it.editionId == editionId) }

    /** The club refunded it by hand. */
    @Transactional
    fun markRefunded(refundId: UUID, by: String): CampRefundView {
        val refund = refundRepository.findById(refundId)
            .orElseThrow { NotFoundException(Messages.FERIAS_REFUND_NOT_FOUND.format(refundId)) }
        if (refund.refundedAt == null) {
            refund.refundedAt = clock.instant()
            refund.refundedBy = by
            log.info("Camp refund {} of {} marked refunded", refund.id, refund.amount)
        }
        return view(refundRepository.save(refund))
    }

    private fun view(refund: CampRefund): CampRefundView {
        refund.feriasEnrollment?.let {
            return CampRefundView(
                refund,
                CampKind.FERIAS,
                it.id!!,
                it.childName,
                it.parent.name,
                it.edition.id!!,
                it.edition.name,
            )
        }
        val place = requireNotNull(refund.coloniasEnrollment) { "Refund ${refund.id} has no place" }
        return CampRefundView(
            refund,
            CampKind.COLONIAS,
            place.id!!,
            place.childName,
            place.parent.name,
            place.edition.id!!,
            place.edition.name,
        )
    }
}
