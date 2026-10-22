package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.util.UUID
import org.apache.pdfbox.Loader
import org.apache.pdfbox.text.PDFTextStripper
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import pt.adcca.config.AssociationProperties
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation

class ReceiptPdfServiceTest {

    private fun service() = ReceiptPdfService(
        association = AssociationProperties(
            address = "Rua do Instituto Nun'Alvres, 54, Caldas da Saúde, 4780-035 Areias",
            nif = "509848206",
            email = "info@adcca.pt",
            phone = "252 000 000",
            website = "www.adcca.pt",
        ),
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
                discount = BigDecimal("5.00"),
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

    @Test
    fun `generated receipt is a single page containing all receipt data`() {
        val pdf = service().generate(paidInvoice())

        Loader.loadPDF(pdf).use { doc ->
            assertEquals(1, doc.numberOfPages, "receipt should be a single page")
            val text = PDFTextStripper().getText(doc).replace("\\s+".toRegex(), " ")

            // Receipt number (top-right) and reference.
            assertTrue(text.contains("2025/3081"), "missing receipt number; text=$text")
            // Payer identity (accents preserved) and address.
            assertTrue(text.contains("Maria São Pião"), "missing payer name; text=$text")
            assertTrue(text.contains("Rua das Flores, 10"), "missing payer address; text=$text")
            assertTrue(text.contains("4780-123") && text.contains("Santo Tirso"), "missing postal/city; text=$text")
            assertTrue(text.contains("123456789"), "missing payer NIF; text=$text")
            // Association NIF.
            assertTrue(text.contains("509848206"), "missing association NIF; text=$text")
            // Line items: Código (from LineItemType.receiptCode) + descriptions.
            assertTrue(text.contains("Mensalidade"), "missing Mensalidade código; text=$text")
            assertTrue(text.contains("Seguro"), "missing Seguro código; text=$text")
            assertTrue(text.contains("Futsal - PETIZES"), "missing line description; text=$text")
            // Summary totals: Soma 50.00, Desconto 5.00, IVA 0.00 (exempt), Total 45.00.
            assertTrue(text.contains("50.00"), "missing Soma 50.00; text=$text")
            assertTrue(text.contains("5.00"), "missing Desconto 5.00; text=$text")
            assertTrue(text.contains("45.00"), "missing Total 45.00; text=$text")
        }
    }

    companion object {
        private const val MIN_PDF_SIZE = 1000
    }
}
