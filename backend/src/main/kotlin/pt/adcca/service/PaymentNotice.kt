package pt.adcca.service

import java.time.LocalDate
import pt.adcca.config.BusinessTime
import pt.adcca.model.IfthenpayTransaction

/**
 * What goes out with a payment email or reminder: the live payment [instruments], the payment note
 * number and its PDF. [pdf] is null when it could not be produced; the email still goes out.
 */
class PaymentNotice(
    val instruments: PaymentInstruments,
    val noteNumber: String?,
    val pdf: ByteArray?,
)

/** How instruments are shown to parents, in the emails and on the note. */
internal object PaymentDisplay {

    private const val REFERENCE_GROUP = 3

    /** ifthenpay references print in groups of three digits: 598 026 190. */
    fun reference(reference: String?): String =
        reference.orEmpty().filter { !it.isWhitespace() }.chunked(REFERENCE_GROUP).joinToString(" ")

    /** The last day the instrument can be paid; `expiresAt` is the start of the following day. */
    fun lastPayableDate(instrument: IfthenpayTransaction): LocalDate? =
        instrument.expiresAt?.minusSeconds(1)?.atZone(BusinessTime.ZONE_ID)?.toLocalDate()
}
