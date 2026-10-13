package pt.adcca.service

import java.time.Clock
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.BusinessTime
import pt.adcca.model.Invoice
import pt.adcca.repository.ReceiptNumberCounterRepository

/**
 * Allocates legal receipt numbers formatted as "YYYY/NNNN".
 *
 * Numbering is per calendar year and resets on 1 January: the first receipt of a new year starts
 * at the admin-configurable [AssociationSettings.receiptNumberStart]; subsequent receipts in the
 * same year increment by one. Allocation is atomic (see [ReceiptNumberCounterRepository.allocateNext]).
 *
 * Must be called inside the transaction that transitions an invoice to PAID so the allocation and
 * the invoice update commit (or roll back) together.
 */
@Service
class ReceiptNumberService(
    private val counterRepository: ReceiptNumberCounterRepository,
    private val settingsService: SettingsService,
    private val clock: Clock = Clock.system(BusinessTime.ZONE_ID),
) {

    /**
     * Allocates and assigns a receipt number to [invoice] if it does not already have one, and
     * returns the formatted value. Idempotent: an invoice that already carries a receipt number
     * keeps it (guards against a replayed PAID transition).
     */
    @Transactional
    fun assign(invoice: Invoice): String {
        invoice.receiptNumber?.let { return it }

        val year = clock.instant().atZone(clock.zone).year
        val start = settingsService.getSettings().receiptNumberStart
        val sequence = counterRepository.allocateNext(year, start)
        val formatted = format(year, sequence)

        invoice.receiptYear = year
        invoice.receiptSequence = sequence
        invoice.receiptNumber = formatted
        return formatted
    }

    companion object {
        private const val SEQUENCE_PAD_WIDTH = 4

        /** Formats "YYYY/NNNN" (sequence zero-padded to at least 4 digits). */
        fun format(year: Int, sequence: Int): String =
            "$year/${sequence.toString().padStart(SEQUENCE_PAD_WIDTH, '0')}"
    }
}
