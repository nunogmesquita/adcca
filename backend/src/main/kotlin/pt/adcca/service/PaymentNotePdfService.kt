package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.time.format.DateTimeFormatter
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Service
import pt.adcca.config.BusinessTime
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.service.PdfTemplateSupport.esc
import pt.adcca.service.PdfTemplateSupport.money

/**
 * Renders the Nota de Pagamento: the receipt's layout with the Vencimento instead of the payment
 * date, plus an "Opções de pagamento" box with the Multibanco entity and reference and the MB WAY
 * link as a QR code. It is not a receipt; the receipt is issued once the invoice is paid.
 *
 * The same note (same number) is attached to the reminders, marked EM ATRASO once the invoice is
 * overdue, with the payment options current at that time.
 */
@Service
class PaymentNotePdfService(
    private val qrCodeService: QrCodeService,
    @Value($$"${app.receipt.assoc-address:Rua de Caldinhas, 4780 Santo Tirso}")
    private val assocAddress: String,
    @Value($$"${app.receipt.assoc-nif:509848206}")
    private val assocNif: String,
    @Value($$"${app.receipt.assoc-email:info@adcca.pt}")
    private val assocEmail: String,
    @Value($$"${app.receipt.assoc-phone:}")
    private val assocPhone: String,
    @Value($$"${app.receipt.assoc-website:www.adcca.pt}")
    private val assocWebsite: String,
) {

    private val dateFormatter = DateTimeFormatter.ofPattern("dd/MM/yyyy").withZone(BusinessTime.ZONE_ID)

    private val template: String by lazy { PdfTemplateSupport.loadTemplate(TEMPLATE_PATH) }

    private val logoDataUri: String by lazy { PdfTemplateSupport.logoDataUri(LOGO_PATH) }

    /** [invoice] must have a payment note number (see [PaymentNoteNumberService]). */
    fun generate(invoice: Invoice, instruments: PaymentInstruments): ByteArray =
        PdfTemplateSupport.renderPdf(fillTemplate(invoice, instruments))

    private fun fillTemplate(invoice: Invoice, instruments: PaymentInstruments): String {
        val parent = invoice.parent
        val items = invoice.lineItems
        val lineSum = PdfTemplateSupport.sumAmount(items) { it.amount }
        val discountSum = PdfTemplateSupport.sumAmount(items) { it.discount }
        val vatSum = PdfTemplateSupport.sumAmount(items, PdfTemplateSupport::lineVat)

        return template
            .replace("{{note_number}}", esc(invoice.paymentNoteNumber ?: ""))
            .replace("{{overdue_mark}}", if (invoice.status == InvoiceStatus.OVERDUE) OVERDUE_MARK else "")
            .replace("{{logo_src}}", logoDataUri)
            .replace("{{assoc_address}}", esc(assocAddress))
            .replace("{{assoc_nif}}", esc(assocNif))
            .replace("{{assoc_email}}", esc(assocEmail))
            .replace("{{assoc_phone}}", esc(assocPhone))
            .replace("{{assoc_website}}", esc(assocWebsite))
            .replace("{{payer_name}}", esc(parent.name))
            .replace("{{payer_address}}", esc(parent.address ?: ""))
            .replace("{{payer_postal_city}}", esc(listOfNotNull(parent.postalCode, parent.city).joinToString(" ")))
            .replace("{{payer_nif}}", esc(parent.nif ?: "—"))
            .replace("{{issue_date}}", esc(dateFormatter.format(invoice.sentAt ?: Instant.now())))
            .replace("{{due_date}}", esc(invoice.dueDate?.let { DATE.format(it) } ?: "—"))
            .replace("{{reference}}", esc(invoice.referenceMonth))
            .replace("{{line_items_rows}}", PdfTemplateSupport.lineItemRows(items))
            .replace("{{observations}}", esc(OBSERVATIONS))
            .replace("{{sum_amount}}", money(lineSum))
            .replace("{{discount_amount}}", money(discountSum))
            .replace("{{vat_amount}}", money(vatSum))
            .replace("{{total_amount}}", money(lineSum.subtract(discountSum).add(vatSum)))
            .replace("{{credit_row}}", creditRow(invoice.creditApplied))
            .replace("{{amount_due}}", money(invoice.netAmount))
            .replace("{{payment_options}}", paymentOptions(invoice, instruments))
    }

    private fun creditRow(credit: BigDecimal): String =
        if (credit.signum() == 0) {
            ""
        } else {
            "<tr><td>Cr&#233;dito aplicado</td><td class=\"sval\">-${money(credit)} &#8364;</td></tr>"
        }

    private fun paymentOptions(invoice: Invoice, instruments: PaymentInstruments): String {
        val multibanco = instruments.multibanco?.let { multibancoCell(it) }
        val mbway = instruments.mbwayLink?.let { mbwayCell(it) }
        if (multibanco == null && mbway == null) {
            return "<table class=\"pay\"><tr><td class=\"pay-title\">Op&#231;&#245;es de pagamento</td></tr>" +
                "<tr><td>Os dados de pagamento n&#227;o est&#227;o dispon&#237;veis neste momento. " +
                "Contacte-nos em ${esc(assocEmail)}.</td></tr></table>"
        }
        val cells = listOfNotNull(multibanco, mbway)
        return "<table class=\"pay\"><tr><td class=\"pay-title\" colspan=\"${cells.size}\">" +
            "Op&#231;&#245;es de pagamento &#8212; ${money(invoice.netAmount)} &#8364;</td></tr>" +
            "<tr>${cells.joinToString("")}</tr></table>"
    }

    private fun multibancoCell(instrument: IfthenpayTransaction): String =
        "<td><div class=\"method\">Multibanco</div><table class=\"mb\">" +
            "<tr><td class=\"k\">Entidade</td><td class=\"ref\">${esc(instrument.entity ?: "")}</td></tr>" +
            "<tr><td class=\"k\">Refer&#234;ncia</td>" +
            "<td class=\"ref\">${esc(groupReference(instrument.reference))}</td></tr>" +
            "<tr><td class=\"k\">Valor</td><td class=\"ref\">${money(instrument.amount)} &#8364;</td></tr>" +
            "</table>${validUntil(instrument)}</td>"

    private fun mbwayCell(instrument: IfthenpayTransaction): String {
        val link = instrument.payLinkUrl ?: ""
        return "<td><div class=\"method\">MB WAY</div>" +
            "<img class=\"qr\" src=\"${qrCodeService.pngDataUri(link)}\" alt=\"QR MB WAY\"/>" +
            "<div class=\"small\">Leia o c&#243;digo ou abra ${esc(link)}</div>${validUntil(instrument)}</td>"
    }

    /** ifthenpay references print in groups of three digits: 598 026 190. */
    private fun groupReference(reference: String?): String =
        reference.orEmpty().filter { !it.isWhitespace() }.chunked(REFERENCE_GROUP).joinToString(" ")

    /** [expiresAt][IfthenpayTransaction.expiresAt] is the start of the day after the last payable day. */
    private fun validUntil(instrument: IfthenpayTransaction): String {
        val last = instrument.expiresAt?.minusSeconds(1)?.let { dateFormatter.format(it) } ?: return ""
        return "<div class=\"small\">V&#225;lido at&#233; $last</div>"
    }

    private companion object {
        const val TEMPLATE_PATH = "receipt/payment-note-template.html"
        const val LOGO_PATH = "receipt/logo-adcca.png"
        const val REFERENCE_GROUP = 3
        const val OBSERVATIONS = "Este documento não serve de recibo. O recibo é enviado após o pagamento."
        const val OVERDUE_MARK = "<span class=\"overdue\">EM ATRASO</span>"
        val DATE: DateTimeFormatter = DateTimeFormatter.ofPattern("dd/MM/yyyy")
    }
}
