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
        val billed = invoiceLineItemRepository.coloniasBilled().toSet()
        return enrollmentRepository.findAll().filter { isGap(it, billed) }
    }

    /** Whether the place is billed for (nothing to settle). */
    @Transactional(readOnly = true)
    fun isGap(place: ColoniasEnrollment): Boolean = isGap(place, invoiceLineItemRepository.coloniasBilled().toSet())

    /** Bills the place on its own off-cycle invoice and sends it. */
    fun billAgain(placeId: UUID) {
        val place = enrollmentRepository.findById(placeId).orElse(null)
        if (place == null || !isGap(place)) throw BadRequestException(Messages.COLONIAS_NOTHING_TO_BILL)
        catchUp.bill(CampEnrollmentConfirmedEvent(CampProgram.COLONIAS, placeId, place.billingMonth))
            ?: throw BadRequestException(Messages.COLONIAS_NOTHING_TO_BILL)
    }

    private fun isGap(place: ColoniasEnrollment, billed: Set<UUID>) =
        place.status != ColoniasEnrollmentStatus.CANCELLED && !place.waitlisted && place.id !in billed &&
            catchUp.monthAlreadyBilled(YearMonth.parse(place.billingMonth), LocalDate.now(clock))
}
