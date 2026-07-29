package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.model.EmailTemplate
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.EmailTemplateRepository
import software.amazon.awssdk.services.ses.SesClient
import software.amazon.awssdk.services.ses.model.SendEmailRequest
import software.amazon.awssdk.services.ses.model.SendEmailResponse
import java.math.BigDecimal
import java.time.Instant
import java.util.UUID

@ExtendWith(MockitoExtension::class)
class EmailServiceTest {

    private val sesClient: SesClient = mock()
    private val emailTemplateRepository: EmailTemplateRepository = mock()

    private fun createService(enabled: Boolean = true): EmailService {
        return EmailService(
            sesClient = sesClient,
            emailTemplateRepository = emailTemplateRepository,
            senderEmail = "noreply@adcca.pt",
            enabled = enabled,
        )
    }

    private fun createParent(): Parent {
        val p = Parent(name = "Maria Silva", email = "maria@test.com", relation = ParentRelation.MAE)
        p.id = UUID.randomUUID()
        p.createdAt = Instant.now()
        p.updatedAt = Instant.now()
        return p
    }

    private fun createInvoice(parent: Parent): Invoice {
        val inv = Invoice(
            parent = parent, referenceMonth = "2026-10",
            grossAmount = BigDecimal("50.00"), creditApplied = BigDecimal("5.00"),
            netAmount = BigDecimal("45.00"), status = InvoiceStatus.SENT,
        )
        inv.id = UUID.randomUUID()
        inv.createdAt = Instant.now()
        inv.updatedAt = Instant.now()
        inv.lineItems.add(InvoiceLineItem(
            invoice = inv, description = "Futsal - PETIZES (Tomás)",
            amount = BigDecimal("30.00"), type = LineItemType.MONTHLY_FEE,
        ))
        inv.lineItems.add(InvoiceLineItem(
            invoice = inv, description = "Seguro - Futsal (Tomás)",
            amount = BigDecimal("20.00"), type = LineItemType.INSURANCE,
        ))
        return inv
    }

    private fun createTemplate(key: String): EmailTemplate {
        val t = EmailTemplate(
            templateKey = key,
            subject = "ADCCA - Pagamento {{month}}",
            bodyHtml = "<p>Olá {{parent_name}},</p>{{line_items_table}}<p>Total: {{net_amount}} EUR</p>" +
                "{{#credit_applied}}<p>Crédito: -{{credit_applied}} EUR</p>{{/credit_applied}}" +
                "<a href=\"{{pay_link}}\">Pagar</a>",
        )
        t.id = UUID.randomUUID()
        t.updatedAt = Instant.now()
        return t
    }

    @Test
    fun `sendPaymentEmail does nothing when disabled`() {
        val service = createService(enabled = false)
        val parent = createParent()
        val invoice = createInvoice(parent)

        service.sendPaymentEmail(invoice, parent, "https://pay.link")

        verify(sesClient, never()).sendEmail(any<SendEmailRequest>())
    }

    @Test
    fun `sendPaymentEmail sends email with rendered template`() {
        val service = createService(enabled = true)
        val parent = createParent()
        val invoice = createInvoice(parent)
        val template = createTemplate(EmailService.TEMPLATE_PAYMENT_NOTIFICATION)

        whenever(emailTemplateRepository.findByTemplateKey(EmailService.TEMPLATE_PAYMENT_NOTIFICATION))
            .thenReturn(template)
        whenever(sesClient.sendEmail(any<SendEmailRequest>()))
            .thenReturn(SendEmailResponse.builder().messageId("msg-123").build())

        service.sendPaymentEmail(invoice, parent, "https://pay.link/abc")

        verify(sesClient).sendEmail(any<SendEmailRequest>())
    }

    @Test
    fun `sendReceiptEmail sends email`() {
        val service = createService(enabled = true)
        val parent = createParent()
        val invoice = createInvoice(parent)
        val template = createTemplate(EmailService.TEMPLATE_PAYMENT_RECEIPT)

        whenever(emailTemplateRepository.findByTemplateKey(EmailService.TEMPLATE_PAYMENT_RECEIPT))
            .thenReturn(template)
        whenever(sesClient.sendEmail(any<SendEmailRequest>()))
            .thenReturn(SendEmailResponse.builder().messageId("msg-456").build())

        service.sendReceiptEmail(invoice, parent)

        verify(sesClient).sendEmail(any<SendEmailRequest>())
    }

    @Test
    fun `renderTemplate replaces all placeholders`() {
        val service = createService()
        val parent = createParent()
        val invoice = createInvoice(parent)

        val html = "<p>{{parent_name}}</p><p>{{net_amount}}</p><p>{{month}}</p>" +
            "{{#credit_applied}}<p>Crédito: {{credit_applied}}</p>{{/credit_applied}}" +
            "<a href=\"{{pay_link}}\">Pagar</a>{{line_items_table}}"

        val result = service.renderTemplate(html, invoice, parent, "https://link.com")

        assertTrue(result.contains("Maria Silva"))
        assertTrue(result.contains("45.00"))
        assertTrue(result.contains("Outubro 2026"))
        assertTrue(result.contains("https://link.com"))
        assertTrue(result.contains("Crédito: 5.00"))
        assertTrue(result.contains("Futsal - PETIZES"))
    }

    @Test
    fun `renderTemplate removes credit block when no credit`() {
        val service = createService()
        val parent = createParent()
        val invoice = createInvoice(parent)
        invoice.creditApplied = BigDecimal.ZERO

        val html = "{{#credit_applied}}<p>Crédito: {{credit_applied}}</p>{{/credit_applied}}"

        val result = service.renderTemplate(html, invoice, parent, null)

        assertFalse(result.contains("Crédito"))
    }

    @Test
    fun `sendPaymentEmail does nothing when template not found`() {
        val service = createService(enabled = true)
        val parent = createParent()
        val invoice = createInvoice(parent)

        whenever(emailTemplateRepository.findByTemplateKey(EmailService.TEMPLATE_PAYMENT_NOTIFICATION))
            .thenReturn(null)

        service.sendPaymentEmail(invoice, parent, "https://pay.link")

        verify(sesClient, never()).sendEmail(any<SendEmailRequest>())
    }
}
