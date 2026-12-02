package pt.adcca.service

import java.time.Clock
import java.time.LocalDate
import java.time.YearMonth
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.BusinessTime
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.ColoniasEnrollment
import pt.adcca.model.ColoniasEnrollmentStatus
import pt.adcca.repository.ColoniasEnrollmentRepository
import pt.adcca.repository.InvoiceLineItemRepository

/**
 * Colónias places whose billing failed: confirmed, their month's invoice run already past, and on
 * no live invoice (the off-cycle invoice wasn't made). The bell lists them; the admin bills again.
 */
@Service
class ColoniasBillingGaps(
    private val enrollmentRepository: ColoniasEnrollmentRepository,
    private val invoiceLineItemRepository: InvoiceLineItemRepository,
    private val catchUp: CampCatchUpBillingListener,
    private val clock: Clock = Clock.system(BusinessTime.ZONE_ID),
) {

    @Transactional(readOnly = true)
    fun gaps(): List<ColoniasEnrollment> {
        val billed = sentOrPaid()
        return enrollmentRepository.findAll().filter { isGap(it, billed) }
    }

    /** Whether the place still needs billing (not on a live invoice the parent was sent). */
    @Transactional(readOnly = true)
    fun isGap(place: ColoniasEnrollment): Boolean = isGap(place, sentOrPaid())

    /**
     * Bills the place on its own off-cycle invoice and sends it. When that invoice was already made
     * but never sent (its delivery failed), it is sent instead of making a second one.
     */
    fun billAgain(placeId: UUID) {
        val place = enrollmentRepository.findById(placeId).orElse(null)
        if (place == null || !isGap(place)) throw BadRequestException(Messages.COLONIAS_NOTHING_TO_BILL)
        val unsent = invoiceLineItemRepository.unsentDraftForColonias(placeId).firstOrNull()
        if (unsent != null) {
            catchUp.deliver(unsent)
            return
        }
        catchUp.bill(CampEnrollmentConfirmedEvent(CampProgram.COLONIAS, placeId, place.billingMonth))
            ?: throw BadRequestException(Messages.COLONIAS_NOTHING_TO_BILL)
    }

    /** Places on a live invoice, minus those whose off-cycle invoice is stuck in DRAFT (never sent). */
    private fun sentOrPaid(): Set<UUID> =
        invoiceLineItemRepository.coloniasBilled().toSet() - invoiceLineItemRepository.coloniasInUnsentDraft().toSet()

    private fun isGap(place: ColoniasEnrollment, billed: Set<UUID>) =
        place.status != ColoniasEnrollmentStatus.CANCELLED && !place.waitlisted && place.id !in billed &&
            catchUp.monthAlreadyBilled(YearMonth.parse(place.billingMonth), LocalDate.now(clock))
}
