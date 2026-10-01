package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import java.math.BigDecimal
import java.time.Instant
import java.util.UUID

class ReceiptPdfServiceTest {

    private fun service() = ReceiptPdfService(
        assocAddress = "Rua de Caldinhas, 4780 Santo Tirso",
        assocNif = "509848206",
        assocEmail = "info@adcca.pt",
        assocPhone = "252 000 000",
        assocWebsite = "www.adcca.pt",
        observations = "Documento processado.",
    )

    private fun paidInvoice(): Invoice {
        val parent = Parent(
            name = "Maria São Pião",
            email = "maria@test.com",
            relation = ParentRelation.MAE,
            nif = "123456789",
            address = "Rua das Flores, 10",
            postalCode = "4780-123",
            city = "Santo Tirso",
        )
        parent.id = UUID.randomUUID()
        val invoice = Invoice(
            parent = parent,
            referenceMonth = "2025-07",
            grossAmount = BigDecimal("50.00"),
            netAmount = BigDecimal("50.00"),
            status = InvoiceStatus.PAID,
        )
        invoice.id = UUID.randomUUID()
        invoice.paidAt = Instant.parse("2025-07-15T10:00:00Z")
        invoice.receiptNumber = "2025/3081"
        invoice.receiptYear = 2025
        invoice.receiptSequence = 3081
        invoice.lineItems.add(
            InvoiceLineItem(
                invoice = invoice,
                description = "Futsal - PETIZES (Tomás)",
                amount = BigDecimal("30.00"),
                type = LineItemType.MONTHLY_FEE,
            ),
        )
        invoice.lineItems.add(
            InvoiceLineItem(
                invoice = invoice,
                description = "Seguro anual",
                amount = BigDecimal("20.00"),
                type = LineItemType.INSURANCE,
            ),
        )
        return invoice
    }

    @Test
    fun `generate produces a non-empty valid PDF`() {
        val pdf = service().generate(paidInvoice())

        assertTrue(pdf.size > MIN_PDF_SIZE, "PDF should be non-trivial, was ${pdf.size} bytes")
        // PDF magic number "%PDF".
        val header = pdf.copyOfRange(0, 4).decodeToString()
        assertTrue(header == "%PDF", "expected PDF header, got '$header'")
    }

    companion object {
        private const val MIN_PDF_SIZE = 1000
    }
}
