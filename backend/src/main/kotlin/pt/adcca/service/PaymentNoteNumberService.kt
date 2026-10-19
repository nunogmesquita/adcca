package pt.adcca.service

import java.time.Clock
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.BusinessTime
import pt.adcca.model.Invoice
import pt.adcca.repository.PaymentNoteNumberCounterRepository

/**
 * Allocates Nota de Pagamento numbers formatted as "YYYY/N".
 *
 * Numbering is per calendar year, starts at 1 and resets on 1 January. Unlike receipts, the number
 * is allocated when the invoice is first sent, and a reminder reuses it.
 */
@Service
class PaymentNoteNumberService(
    private val counterRepository: PaymentNoteNumberCounterRepository,
    private val clock: Clock = Clock.system(BusinessTime.ZONE_ID),
) {

    /**
     * Allocates and assigns a payment note number to [invoice] if it does not have one yet, and
     * returns the formatted value. Idempotent: resending keeps the original number.
     */
    @Transactional
    fun assign(invoice: Invoice): String {
        invoice.paymentNoteNumber?.let { return it }

        val year = clock.instant().atZone(clock.zone).year
        val sequence = counterRepository.allocateNext(year)

        invoice.paymentNoteYear = year
        invoice.paymentNoteSequence = sequence
        invoice.paymentNoteNumber = format(year, sequence)
        return invoice.paymentNoteNumber!!
    }

    companion object {
        /** Formats "YYYY/N" (no zero padding). */
        fun format(year: Int, sequence: Int): String = "$year/$sequence"
    }
}
