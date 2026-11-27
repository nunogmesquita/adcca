package pt.adcca.service

import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import pt.adcca.model.Invoice

/**
 * Sends the payment emails (monthly notice, resend and reminders) with everything a parent needs to
 * pay: it makes sure the invoice has its payment note number and live payment instruments, builds
 * the Nota de Pagamento PDF and hands them to [EmailService].
 *
 * A PDF failure never stops the email: it goes out without the attachment, since the same payment
 * data is in the email body.
 */
@Service
class PaymentNoticeService(
    private val paymentNoteNumberService: PaymentNoteNumberService,
    private val paymentInstrumentService: PaymentInstrumentService,
    private val paymentNotePdfService: PaymentNotePdfService,
    private val emailService: EmailService,
) {

    private val log = LoggerFactory.getLogger(PaymentNoticeService::class.java)

    fun sendPaymentEmail(invoice: Invoice) {
        emailService.sendPaymentEmail(invoice, invoice.parent, prepare(invoice))
    }

    /** True when the reminder was dispatched; see [EmailService.sendPaymentReminder]. */
    fun sendReminder(invoice: Invoice): Boolean =
        emailService.sendPaymentReminder(invoice, invoice.parent, prepare(invoice))

    /** The note number, live payment instruments and note PDF of [invoice], issuing what is missing. */
    fun prepare(invoice: Invoice): PaymentNotice {
        // Invoices sent before payment notes existed get their number on first reminder; others keep theirs.
        val noteNumber = paymentNoteNumberService.assign(invoice)
        val instruments = paymentInstrumentService.ensureLivePair(invoice)
        val pdf = try {
            paymentNotePdfService.generate(invoice, instruments)
        } catch (@Suppress("TooGenericExceptionCaught") e: Exception) {
            log.error(
                "Failed to generate the payment note PDF for invoice {}; sending without it: {}",
                invoice.id,
                e.message,
                e,
            )
            null
        }
        return PaymentNotice(instruments, noteNumber, pdf)
    }
}
