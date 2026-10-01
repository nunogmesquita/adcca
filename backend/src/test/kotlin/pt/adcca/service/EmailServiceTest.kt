package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.model.Athlete
import pt.adcca.model.EmailTemplate
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.EmailTemplateRepository
import software.amazon.awssdk.services.sesv2.SesV2Client
import software.amazon.awssdk.services.sesv2.model.SendEmailRequest
import software.amazon.awssdk.services.sesv2.model.SendEmailResponse

@ExtendWith(MockitoExtension::class)
class EmailServiceTest {

    private val sesClient: SesV2Client = mock()
    private val emailTemplateRepository: EmailTemplateRepository = mock()

    private fun createService(enabled: Boolean = true): EmailService {
        return EmailService(
            sesClient = sesClient,
            emailTemplateRepository = emailTemplateRepository,
            senderEmail = "noreply@adcca.pt",
            enabled = enabled,
            contactRecipient = "info@adcca.pt",
        )
    }

    private fun createParent(): Parent {
        val p = Parent(name = "Maria Silva", email = "maria@test.com", relation = ParentRelation.MAE)
        p.id = UUID.randomUUID()
        p.createdAt = Instant.now()
        p.updatedAt = Instant.now()
        return p
    }

    private fun createAthlete(parent: Parent, birthDate: LocalDate): Athlete {
        return Athlete(
            name = "Tomás Silva",
            birthDate = birthDate,
            gender = Gender.M,
            parent = parent,
        )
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

    @Test
    fun `sendBirthdayEmail renders parent athlete and age placeholders`() {
        val service = createService(enabled = true)
        val parent = createParent()
        val athlete = createAthlete(parent, LocalDate.of(2014, 8, 4))
        val template = EmailTemplate(
            templateKey = EmailService.TEMPLATE_BIRTHDAY_CONGRATULATIONS,
            subject = "Feliz aniversário, {{athlete_name}}!",
            bodyHtml = "<p>{{parent_name}}</p><p>{{athlete_name}}</p><p>{{athlete_age}}</p>",
        )
        val requestCaptor = argumentCaptor<SendEmailRequest>()

        whenever(emailTemplateRepository.findByTemplateKey(EmailService.TEMPLATE_BIRTHDAY_CONGRATULATIONS))
            .thenReturn(template)
        whenever(sesClient.sendEmail(any<SendEmailRequest>()))
            .thenReturn(SendEmailResponse.builder().messageId("msg-birthday").build())

        service.sendBirthdayEmail(athlete, LocalDate.of(2026, 8, 4))

        verify(sesClient).sendEmail(requestCaptor.capture())
        val sentMessage = requestCaptor.firstValue.content().simple()
        assertEquals("Feliz aniversário, Tomás Silva!", sentMessage.subject().data())
        assertEquals(parent.email, requestCaptor.firstValue.destination().toAddresses().single())
        assertTrue(sentMessage.body().html().data().contains("Maria Silva"))
        assertTrue(sentMessage.body().html().data().contains("Tomás Silva"))
        assertTrue(sentMessage.body().html().data().contains("12"))
    }

    // --- Enrollment confirmation tests ---

    @Test
    fun `sendEnrollmentConfirmation sends email with activities list`() {
        val service = createService(enabled = true)
        val parent = createParent()
        val template = EmailTemplate(
            templateKey = EmailService.TEMPLATE_ENROLLMENT_CONFIRMATION,
            subject = "ADCCA - Confirmação de inscrição",
            bodyHtml = "<p>{{parent_name}}</p><p>{{athlete_name}}</p>{{activities_list}}<p>{{season}}</p>",
        )
        template.id = UUID.randomUUID()
        template.updatedAt = Instant.now()

        whenever(emailTemplateRepository.findByTemplateKey(EmailService.TEMPLATE_ENROLLMENT_CONFIRMATION))
            .thenReturn(template)
        whenever(sesClient.sendEmail(any<SendEmailRequest>()))
            .thenReturn(SendEmailResponse.builder().messageId("msg-enroll").build())

        service.sendEnrollmentConfirmation(parent, "Tomás Silva", listOf("Futsal - Petizes", "Voleibol - Minis"), "2026/2027")

        verify(sesClient).sendEmail(any<SendEmailRequest>())
    }

    @Test
    fun `sendEnrollmentConfirmation does nothing when disabled`() {
        val service = createService(enabled = false)
        val parent = createParent()

        service.sendEnrollmentConfirmation(parent, "Tomás", listOf("Futsal"), "2026/2027")

        verify(sesClient, never()).sendEmail(any<SendEmailRequest>())
    }

    @Test
    fun `sendEnrollmentConfirmation does nothing when template not found`() {
        val service = createService(enabled = true)
        val parent = createParent()

        whenever(emailTemplateRepository.findByTemplateKey(EmailService.TEMPLATE_ENROLLMENT_CONFIRMATION))
            .thenReturn(null)

        service.sendEnrollmentConfirmation(parent, "Tomás", listOf("Futsal"), "2026/2027")

        verify(sesClient, never()).sendEmail(any<SendEmailRequest>())
    }

    // --- Waitlist opening tests ---

    @Test
    fun `sendWaitlistOpening sends email with rendered placeholders`() {
        val service = createService(enabled = true)
        val parent = createParent()
        val template = EmailTemplate(
            templateKey = EmailService.TEMPLATE_WAITLIST_OPENING,
            subject = "ADCCA - Vaga disponível para {{athlete_name}}",
            bodyHtml = "<p>{{parent_name}}</p><p>{{athlete_name}}</p><p>{{activity}}</p><p>{{season}}</p>",
        )
        template.id = UUID.randomUUID()
        template.updatedAt = Instant.now()

        whenever(emailTemplateRepository.findByTemplateKey(EmailService.TEMPLATE_WAITLIST_OPENING))
            .thenReturn(template)
        val captor = argumentCaptor<SendEmailRequest>()
        whenever(sesClient.sendEmail(captor.capture()))
            .thenReturn(SendEmailResponse.builder().messageId("msg-wait").build())

        service.sendWaitlistOpening(parent, "Tomás Silva", "Futsal - Petizes", "2026/2027")

        verify(sesClient).sendEmail(any<SendEmailRequest>())
        val sent = captor.firstValue
        val subject = sent.content().simple().subject().data()
        val body = sent.content().simple().body().html().data()
        assertTrue(subject.contains("Tomás Silva"))
        assertTrue(body.contains("Maria"))
        assertTrue(body.contains("Futsal - Petizes"))
        assertTrue(body.contains("2026/2027"))
    }

    @Test
    fun `sendWaitlistOpening does nothing when disabled`() {
        val service = createService(enabled = false)
        val parent = createParent()

        service.sendWaitlistOpening(parent, "Tomás", "Futsal - Petizes", "2026/2027")

        verify(sesClient, never()).sendEmail(any<SendEmailRequest>())
    }

    @Test
    fun `sendWaitlistOpening does nothing when template not found`() {
        val service = createService(enabled = true)
        val parent = createParent()

        whenever(emailTemplateRepository.findByTemplateKey(EmailService.TEMPLATE_WAITLIST_OPENING))
            .thenReturn(null)

        service.sendWaitlistOpening(parent, "Tomás", "Futsal - Petizes", "2026/2027")

        verify(sesClient, never()).sendEmail(any<SendEmailRequest>())
    }

    @Test
    fun `sendColoniaConfirmation sends email`() {
        val service = createService(enabled = true)
        val template = EmailTemplate(
            templateKey = EmailService.TEMPLATE_COLONIA_CONFIRMATION,
            subject = "ADCCA - Colónias",
            bodyHtml = "<p>{{parent_name}}</p><p>{{child_name}}</p><p>{{edition_name}}</p><p>{{dates}}</p>",
        )
        template.id = UUID.randomUUID()
        template.updatedAt = Instant.now()

        whenever(emailTemplateRepository.findByTemplateKey(EmailService.TEMPLATE_COLONIA_CONFIRMATION))
            .thenReturn(template)
        whenever(sesClient.sendEmail(any<SendEmailRequest>()))
            .thenReturn(SendEmailResponse.builder().messageId("msg-col").build())

        service.sendColoniaConfirmation("maria@test.com", "Maria", "João", "Semana 1", "14-18 Jul")

        verify(sesClient).sendEmail(any<SendEmailRequest>())
    }

    @Test
    fun `sendColoniaConfirmation does nothing when disabled`() {
        val service = createService(enabled = false)

        service.sendColoniaConfirmation("maria@test.com", "Maria", "João", "Semana 1", "14-18 Jul")

        verify(sesClient, never()).sendEmail(any<SendEmailRequest>())
    }

    @Test
    fun `sendColoniaConfirmation does not throw when SES fails`() {
        val service = createService(enabled = true)
        val template = EmailTemplate(
            templateKey = EmailService.TEMPLATE_COLONIA_CONFIRMATION,
            subject = "ADCCA - Colónias",
            bodyHtml = "<p>{{parent_name}}</p><p>{{child_name}}</p><p>{{edition_name}}</p><p>{{dates}}</p>",
        )
        template.id = UUID.randomUUID()
        template.updatedAt = Instant.now()

        whenever(emailTemplateRepository.findByTemplateKey(EmailService.TEMPLATE_COLONIA_CONFIRMATION))
            .thenReturn(template)
        whenever(sesClient.sendEmail(any<SendEmailRequest>()))
            .thenThrow(RuntimeException("SES connection timeout"))

        // Should not throw
        service.sendColoniaConfirmation("maria@test.com", "Maria", "João", "Semana 1", "14-18 Jul")
    }

    @Test
    fun `sendFeriasConfirmation sends email with tiers`() {
        val service = createService(enabled = true)
        val template = EmailTemplate(
            templateKey = EmailService.TEMPLATE_FERIAS_CONFIRMATION,
            subject = "ADCCA - Férias",
            bodyHtml = "<p>{{parent_name}}</p><p>{{child_name}}</p><p>{{edition_name}}</p>{{tiers_list}}",
        )
        template.id = UUID.randomUUID()
        template.updatedAt = Instant.now()

        whenever(emailTemplateRepository.findByTemplateKey(EmailService.TEMPLATE_FERIAS_CONFIRMATION))
            .thenReturn(template)
        whenever(sesClient.sendEmail(any<SendEmailRequest>()))
            .thenReturn(SendEmailResponse.builder().messageId("msg-fer").build())

        service.sendFeriasConfirmation("maria@test.com", "Maria", "Pedro", "Julho 2026", listOf("Manhã", "Tarde"))

        verify(sesClient).sendEmail(any<SendEmailRequest>())
    }

    @Test
    fun `sendFeriasConfirmation does nothing when disabled`() {
        val service = createService(enabled = false)

        service.sendFeriasConfirmation("maria@test.com", "Maria", "Pedro", "Julho 2026", listOf("Manhã"))

        verify(sesClient, never()).sendEmail(any<SendEmailRequest>())
    }

    @Test
    fun `sendEquipmentConfirmation sends email with items list`() {
        val service = createService(enabled = true)
        val parent = createParent()
        val template = EmailTemplate(
            templateKey = EmailService.TEMPLATE_EQUIPMENT_CONFIRMATION,
            subject = "ADCCA - Equipamentos",
            bodyHtml = "<p>{{parent_name}}</p><p>{{athlete_name}}</p>{{items_list}}",
        )
        template.id = UUID.randomUUID()
        template.updatedAt = Instant.now()

        whenever(emailTemplateRepository.findByTemplateKey(EmailService.TEMPLATE_EQUIPMENT_CONFIRMATION))
            .thenReturn(template)
        whenever(sesClient.sendEmail(any<SendEmailRequest>()))
            .thenReturn(SendEmailResponse.builder().messageId("msg-eq").build())

        service.sendEquipmentConfirmation(parent, "Tomás Silva", listOf("T-shirt jogo x2", "Calções x1"))

        verify(sesClient).sendEmail(any<SendEmailRequest>())
    }

    @Test
    fun `sendEquipmentConfirmation does nothing when disabled`() {
        val service = createService(enabled = false)
        val parent = createParent()

        service.sendEquipmentConfirmation(parent, "Tomás", listOf("T-shirt"))

        verify(sesClient, never()).sendEmail(any<SendEmailRequest>())
    }

    // --- SES v2 parity regression ---

    /**
     * Guards the SES v1 -> v2 migration: every transactional send funnels through the single
     * private sendEmail(), so one representative dispatch must produce a well-formed sesv2
     * SendEmailRequest — from address, single destination, and a UTF-8 HTML simple content body.
     */
    @Test
    fun `sendEmail builds a well-formed SES v2 request with sender, destination and UTF-8 HTML body`() {
        val service = createService(enabled = true)
        val parent = createParent()
        val invoice = createInvoice(parent)
        val template = createTemplate(EmailService.TEMPLATE_PAYMENT_NOTIFICATION)

        whenever(emailTemplateRepository.findByTemplateKey(EmailService.TEMPLATE_PAYMENT_NOTIFICATION))
            .thenReturn(template)
        val captor = argumentCaptor<SendEmailRequest>()
        whenever(sesClient.sendEmail(captor.capture()))
            .thenReturn(SendEmailResponse.builder().messageId("msg-parity").build())

        service.sendPaymentEmail(invoice, parent, "https://pay.link/parity")

        val request = captor.firstValue
        assertEquals("noreply@adcca.pt", request.fromEmailAddress())
        assertEquals(parent.email, request.destination().toAddresses().single())
        val content = request.content().simple()
        assertEquals("UTF-8", content.subject().charset())
        assertEquals("UTF-8", content.body().html().charset())
        assertTrue(content.body().html().data().contains("Olá Maria Silva"))
    }

    // --- Receipt PDF attachment (raw MIME) tests ---

    @Test
    fun `sendReceiptEmailWithPdf sends a raw MIME message carrying the PDF attachment`() {
        val service = createService(enabled = true)
        val parent = createParent()
        val invoice = createInvoice(parent)
        val template = createTemplate(EmailService.TEMPLATE_PAYMENT_RECEIPT)
        val pdf = "%PDF-1.7 fake-receipt-bytes".toByteArray()

        whenever(emailTemplateRepository.findByTemplateKey(EmailService.TEMPLATE_PAYMENT_RECEIPT))
            .thenReturn(template)
        val captor = argumentCaptor<SendEmailRequest>()
        whenever(sesClient.sendEmail(captor.capture()))
            .thenReturn(SendEmailResponse.builder().messageId("msg-receipt-pdf").build())

        service.sendReceiptEmailWithPdf(invoice, parent, pdf, "2025/3081")

        verify(sesClient).sendEmail(any<SendEmailRequest>())
        val request = captor.firstValue
        assertEquals("noreply@adcca.pt", request.fromEmailAddress())
        assertEquals(parent.email, request.destination().toAddresses().single())
        // SES v2 attachments ride a raw MIME payload, not simple content.
        assertNull(request.content().simple())
        val mime = request.content().raw().data().asByteArray().decodeToString()
        assertTrue(mime.contains("multipart/mixed"), "expected a multipart/mixed MIME envelope")
        assertTrue(mime.contains("Recibo_2025_3081.pdf"), "expected the PDF attachment filename")
        assertTrue(mime.contains("application/pdf"), "expected the PDF content type")
    }

    @Test
    fun `sendReceiptEmailWithPdf does nothing when disabled`() {
        val service = createService(enabled = false)
        val parent = createParent()
        val invoice = createInvoice(parent)

        service.sendReceiptEmailWithPdf(invoice, parent, "pdf".toByteArray(), "2025/0001")

        verify(sesClient, never()).sendEmail(any<SendEmailRequest>())
    }
}
