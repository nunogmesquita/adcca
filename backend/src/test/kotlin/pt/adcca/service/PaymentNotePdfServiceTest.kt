package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.apache.pdfbox.Loader
import org.apache.pdfbox.pdmodel.interactive.action.PDActionURI
import org.apache.pdfbox.pdmodel.interactive.annotation.PDAnnotationLink
import org.apache.pdfbox.text.PDFTextStripper
import org.apache.pdfbox.text.TextPosition
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import pt.adcca.config.AssociationProperties
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.model.PaymentMethod
import pt.adcca.model.enums.ParentRelation

class PaymentNotePdfServiceTest {

    private val service = PaymentNotePdfService(
        QrCodeService(),
        AssociationProperties(
            address = "Rua do Instituto Nun'Alvres, 54, Caldas da Saúde, 4780-035 Areias",
            nif = "509848206",
            email = "info@adcca.pt",
            phone = "",
            website = "www.adcca.pt",
        ),
    )

    private fun invoice(status: InvoiceStatus = InvoiceStatus.SENT, credit: String = "0.00"): Invoice {
        val parent = Parent(
            name = "Maria São Pião", email = "maria@test.com", relation = ParentRelation.MAE,
            nif = "123456789",
        ).apply { id = UUID.randomUUID() }
        val net = BigDecimal("50.00").subtract(BigDecimal(credit))
        return Invoice(
            parent = parent, referenceMonth = "2026-11", grossAmount = BigDecimal("50.00"),
            creditApplied = BigDecimal(credit), netAmount = net, status = status,
        ).apply {
            id = UUID.randomUUID()
            sentAt = Instant.parse("2026-11-08T08:00:00Z")
            dueDate = LocalDate.of(2026, 11, 16)
            paymentNoteNumber = "2026/7"
            lineItems.add(
                InvoiceLineItem(
                    invoice = this, description = "Futsal - PETIZES (Tomás)",
                    amount = BigDecimal("50.00"), type = LineItemType.MONTHLY_FEE,
                ),
            )
        }
    }

    private fun instruments(invoice: Invoice) = PaymentInstruments(
        multibanco = IfthenpayTransaction(
            invoice = invoice, orderId = "100001", method = PaymentMethod.MULTIBANCO, amount = invoice.netAmount,
            entity = "12537", reference = "598026190", expiresAt = Instant.parse("2026-12-17T00:00:00Z"),
        ),
        mbwayLink = IfthenpayTransaction(
            invoice = invoice, orderId = "100002", method = PaymentMethod.MBWAY_LINK, amount = invoice.netAmount,
            payLinkUrl = "https://pinpay.pt/KqfgyoYz5X", expiresAt = Instant.parse("2026-12-17T00:00:00Z"),
        ),
    )

    private fun textOf(pdf: ByteArray): String = Loader.loadPDF(pdf).use { doc ->
        assertEquals(1, doc.numberOfPages, "the note should be a single page")
        PDFTextStripper().getText(doc).replace("\\s+".toRegex(), " ")
    }

    @Test
    fun `the note shows the number, the due date and the payment options`() {
        val invoice = invoice()

        val text = textOf(service.generate(invoice, instruments(invoice)))

        assertTrue(text.contains("Nota de Pagamento n.º 2026/7"), text)
        assertTrue(text.contains("VENCIMENTO 16/11/2026"), text)
        assertTrue(text.contains("Maria São Pião") && text.contains("123456789"), text)
        assertTrue(text.contains("Futsal - PETIZES"), text)
        assertTrue(text.contains("Entidade") && text.contains("12537"), text)
        assertTrue(text.contains("598 026 190"), text)
        assertTrue(text.contains("MB WAY") && text.contains("https://pinpay.pt/KqfgyoYz5X"), text)
        assertTrue(text.contains("Válido até 16/12/2026"), text)
        assertTrue(text.contains("não serve de recibo"), text)
        assertFalse(text.contains("EM ATRASO"), text)
    }

    @Test
    fun `with invoices on our page the code leads there and the reference stays`() {
        val invoice = invoice()
        val instruments = instruments(invoice).copy(mbwayLink = null, pageUrl = "https://adcca.pt/pagar/abc")

        val pdf = service.generate(invoice, instruments)

        val text = textOf(pdf)
        assertTrue(text.contains("MB WAY") && text.contains("abra a página de pagamento"), text)
        assertTrue(text.contains("598 026 190"), text)
        val links = Loader.loadPDF(pdf).use { doc ->
            doc.pages.flatMap { it.annotations }.filterIsInstance<PDAnnotationLink>()
                .mapNotNull { (it.action as? PDActionURI)?.uri }
        }
        assertEquals(listOf("https://adcca.pt/pagar/abc"), links)
    }

    @Test
    fun `an overdue invoice is marked EM ATRASO`() {
        val invoice = invoice(InvoiceStatus.OVERDUE)

        assertTrue(textOf(service.generate(invoice, instruments(invoice))).contains("EM ATRASO"))
    }

    @Test
    fun `applied credit is shown and the amount to pay is the net amount`() {
        val invoice = invoice(credit = "5.00")

        val text = textOf(service.generate(invoice, instruments(invoice)))

        assertTrue(text.contains("Crédito aplicado") && text.contains("-5,00"), text)
        assertTrue(text.contains("Total a pagar 45,00"), text)
    }

    @Test
    fun `without instruments the note says the payment data is unavailable`() {
        val invoice = invoice()

        val text = textOf(service.generate(invoice, PaymentInstruments(null, null)))

        assertTrue(text.contains("não estão disponíveis"), text)
    }

    private fun discounted(): Invoice = invoice().apply {
        lineItems.clear()
        lineItems.add(
            InvoiceLineItem(
                invoice = this, description = "Futsal - PETIZES (Tomás)",
                amount = BigDecimal("12.50"), discount = BigDecimal("1.25"), type = LineItemType.MONTHLY_FEE,
            ),
        )
        grossAmount = BigDecimal("11.25")
        netAmount = BigDecimal("11.25")
    }

    @Test
    fun `a discount is shown as a negative amount, on the line and in the totals`() {
        val invoice = discounted()

        val text = textOf(service.generate(invoice, instruments(invoice)))

        assertTrue(text.contains("12,50 € 0% -1,25 €"), text)
        assertTrue(text.contains("Desconto -1,25 €"), text)
        assertTrue(text.contains("Total a pagar 11,25 €"), text)
    }

    @Test
    fun `every amount on the note uses the decimal comma`() {
        val invoice = discounted()

        val text = textOf(service.generate(invoice, instruments(invoice)))

        assertFalse(Regex("\\d\\.\\d{2} €").containsMatchIn(text), text)
    }

    @Test
    fun `the payment options title carries no amount but the Multibanco box keeps its value`() {
        val invoice = invoice()

        val text = textOf(service.generate(invoice, instruments(invoice)))

        assertTrue(text.contains("Opções de pagamento Multibanco"), text)
        assertFalse(text.contains("Opções de pagamento —"), text)
        assertTrue(text.contains("Valor 50,00 €"), text)
    }

    @Test
    fun `the totals block sits on the right half of the page and no amount breaks over two lines`() {
        val invoice = discounted()
        val pdf = service.generate(invoice, instruments(invoice))

        Loader.loadPDF(pdf).use { doc ->
            val width = doc.getPage(0).mediaBox.width
            var totalLabelX = Float.NaN
            var totalRow = Float.NaN
            var totalRightEdge = 0f
            val stripper = object : PDFTextStripper() {
                override fun writeString(text: String, positions: MutableList<TextPosition>) {
                    if (text.startsWith("Total a pagar")) {
                        totalLabelX = positions.first().x
                        totalRow = positions.first().y
                    }
                    // everything on the "Total a pagar" row: its right end is the block's right edge
                    if (kotlin.math.abs(positions.first().y - totalRow) < 1f) {
                        totalRightEdge = maxOf(totalRightEdge, positions.last().x + positions.last().width)
                    }
                    super.writeString(text, positions)
                }
            }
            val lines = stripper.getText(doc).lines()

            assertTrue(totalLabelX > width / 2, "totals label starts at $totalLabelX of $width")
            assertTrue(totalRightEdge > width * 0.85f, "totals end at $totalRightEdge of $width")
            // an amount split from its euro sign would leave a line ending in the number
            assertFalse(lines.any { Regex("\\d,\\d{2}$").containsMatchIn(it.trim()) && !it.contains("€") && !it.contains("Valor") })
        }
    }
}
