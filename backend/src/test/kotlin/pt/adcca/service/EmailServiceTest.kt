package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertArrayEquals
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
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
import org.springframework.transaction.support.TransactionSynchronization
import org.springframework.transaction.support.TransactionSynchronizationManager
import org.thymeleaf.spring6.SpringTemplateEngine
import org.thymeleaf.templateresolver.ClassLoaderTemplateResolver
import pt.adcca.config.AssociationProperties
import pt.adcca.controller.dto.ContactRequest
import pt.adcca.model.Athlete
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.model.PaymentMethod
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import software.amazon.awssdk.services.sesv2.SesV2Client
import software.amazon.awssdk.services.sesv2.model.AttachmentContentTransferEncoding
import software.amazon.awssdk.services.sesv2.model.Message
import software.amazon.awssdk.services.sesv2.model.SendEmailRequest
import software.amazon.awssdk.services.sesv2.model.SendEmailResponse

@ExtendWith(MockitoExtension::class)
class EmailServiceTest {

    private val sesClient: SesV2Client = mock()

    private fun createService(enabled: Boolean = true, renderer: EmailRenderer = testEmailRenderer()): EmailService {
        return EmailService(
            sesClient = sesClient,
            emailRenderer = renderer,
            senderEmail = "noreply@adcca.pt",
            enabled = enabled,
            contactRecipient = "info@adcca.pt",
        )
    }

    private fun createParent(name: String = "Maria Silva"): Parent {
        val p = Parent(name = name, email = "maria@test.com", relation = ParentRelation.MAE)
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

    private fun notice(
        mbwayLink: String?,
        pdf: ByteArray? = null,
        multibanco: Boolean = false,
        pageUrl: String? = null,
    ): PaymentNotice {
        val invoice = createInvoice(createParent())
        return PaymentNotice(
            instruments = PaymentInstruments(
                multibanco = IfthenpayTransaction(
                    invoice = invoice, orderId = "100001", method = PaymentMethod.MULTIBANCO,
                    amount = invoice.netAmount, entity = "12537", reference = "598026190",
                    expiresAt = Instant.parse("2026-12-17T00:00:00Z"),
                ).takeIf { multibanco },
                mbwayLink = mbwayLink?.let {
                    IfthenpayTransaction(
                        invoice = invoice, orderId = "100002", method = PaymentMethod.MBWAY_LINK,
                        amount = invoice.netAmount, payLinkUrl = it,
                    )
                },
                pageUrl = pageUrl,
            ),
            noteNumber = "2026/7",
            pdf = pdf,
        )
    }

    /** Stubs SES and returns a captor holding every request sent. */
    private fun captureSent() = argumentCaptor<SendEmailRequest>().also { captor ->
        whenever(sesClient.sendEmail(captor.capture()))
            .thenReturn(SendEmailResponse.builder().messageId("msg-123").build())
    }

    private val SendEmailRequest.message: Message get() = content().simple()
    private val SendEmailRequest.subject: String get() = message.subject().data()
    private val SendEmailRequest.html: String get() = message.body().html().data()

    // --- Disabled / render failure ---

    @Test
    fun `sendPaymentEmail does nothing when disabled`() {
        val service = createService(enabled = false)
        val parent = createParent()

        service.sendPaymentEmail(createInvoice(parent), parent, notice("https://pay.link"))

        verify(sesClient, never()).sendEmail(any<SendEmailRequest>())
    }

    @Test
    fun `send methods skip the email when the template fails to render`() {
        val brokenRenderer = EmailRenderer(
            templateEngine = SpringTemplateEngine().apply {
                setTemplateResolver(ClassLoaderTemplateResolver().apply { prefix = "no-such-dir/" })
            },
            assetBaseUrl = "https://assets.example.com",
            association = AssociationProperties(address = "", nif = "", email = "", phone = "", website = ""),
        )
        val service = createService(renderer = brokenRenderer)
        val parent = createParent()
        val invoice = createInvoice(parent)

        service.sendPaymentEmail(invoice, parent, notice("https://pay.link"))
        assertFalse(service.sendPaymentReminder(invoice, parent, notice(null)))
        assertFalse(service.sendEquipmentPickupReady("maria@test.com", "Maria", EquipmentEmailLines(emptyList(), emptyList())))

        verify(sesClient, never()).sendEmail(any<SendEmailRequest>())
    }

    // --- Invoice emails ---

    @Test
    fun `greeting uses only the first and last name of the parent`() {
        val sent = captureSent()
        val parent = createParent("Maria Ana da Silva Santos")

        createService().sendPaymentEmail(createInvoice(parent), parent, notice("https://pay.link/abc"))

        assertTrue(sent.firstValue.html.contains("Olá <span>Maria Santos</span>"))
    }

    @Test
    fun `sendPaymentEmail renders invoice details, line items, credit and pay link`() {
        val sent = captureSent()
        val parent = createParent()

        createService().sendPaymentEmail(createInvoice(parent), parent, notice("https://pay.link/abc"))

        val request = sent.firstValue
        assertEquals("ADCCA - Pagamento mensal Outubro 2026", request.subject)
        assertTrue(request.html.contains("Olá <span>Maria Silva</span>"))
        assertTrue(request.html.contains("45.00"))
        assertTrue(request.html.contains("Futsal - PETIZES (Tomás)"))
        assertTrue(request.html.contains("30.00 EUR"))
        assertTrue(request.html.contains("Crédito aplicado: -<span>5.00</span> EUR"))
        assertTrue(request.html.contains("href=\"https://pay.link/abc\""))
    }

    @Test
    fun `invoice emails omit the credit block when no credit was applied`() {
        val sent = captureSent()
        val parent = createParent()
        val invoice = createInvoice(parent).apply { creditApplied = BigDecimal.ZERO }

        createService().sendPaymentEmail(invoice, parent, notice("https://pay.link"))
        createService().sendInvoicesCancelled(parent.email, parent.name, listOf(CancelledInvoice.of(invoice)))

        assertFalse(sent.firstValue.html.contains("Crédito"))
        assertFalse(sent.secondValue.html.contains("crédito"))
    }

    @Test
    fun `a single cancelled invoice mentions restored credit when credit was applied`() {
        val sent = captureSent()
        val parent = createParent()

        createService().sendInvoicesCancelled(parent.email, parent.name, listOf(CancelledInvoice.of(createInvoice(parent))))

        assertEquals("ADCCA - Fatura anulada Outubro 2026", sent.firstValue.subject)
        assertTrue(sent.firstValue.html.contains("foi reposto na sua conta"))
    }

    @Test
    fun `sendInvoicesCancelled lists every month in one email, with the credit restored`() {
        val sent = captureSent()

        createService().sendInvoicesCancelled(
            "maria@test.com",
            "Maria Silva",
            listOf(
                CancelledInvoice("2026-10", BigDecimal("2.00")),
                CancelledInvoice("2026-09", BigDecimal("3.00")),
            ),
        )

        assertEquals(1, sent.allValues.size)
        assertEquals("ADCCA - Faturas anuladas", sent.firstValue.subject)
        val html = sent.firstValue.html
        assertTrue(html.indexOf("Setembro 2026") in 0 until html.indexOf("Outubro 2026"))
        assertTrue(html.contains("<span>5.00</span> EUR) foi reposto"))
    }

    @Test
    fun `sendAdminNotifications lists the new items by kind, with links, to the notification address`() {
        val sent = captureSent()
        val service = EmailService(
            sesClient = sesClient,
            emailRenderer = testEmailRenderer(),
            senderEmail = "noreply@adcca.pt",
            enabled = true,
            contactRecipient = "info@adcca.pt",
            notificationRecipient = "avisos@adcca.pt",
        )

        val dispatched = service.sendAdminNotifications(
            mapOf(
                pt.adcca.model.AdminNotificationKind.EDUCATOR_CHILD_CLAIMS to listOf(
                    pt.adcca.service.notifications.NotificationLine("a1", "Tomás Silva (EE Maria Silva)", "/admin/atletas/a1"),
                ),
                pt.adcca.model.AdminNotificationKind.DUPLICATES to listOf(
                    pt.adcca.service.notifications.NotificationLine("d1", "Ana e Ana podem ser a mesma pessoa", "/admin/atletas/x"),
                ),
            ),
        )

        assertTrue(dispatched)
        val email = sent.firstValue
        assertEquals(listOf("avisos@adcca.pt"), email.destination().toAddresses())
        assertEquals("ADCCA - 2 novas notificações", email.subject)
        assertTrue(email.html.contains("Filhos de educadores por confirmar"))
        assertTrue(email.html.contains("/admin/atletas/a1"))
        // In the bell's order: duplicates first.
        assertTrue(email.html.indexOf("Possíveis atletas duplicados") < email.html.indexOf("Filhos de educadores"))
    }

    @Test
    fun `sendAdminNotifications sends nothing when email is disabled`() {
        val line = pt.adcca.service.notifications.NotificationLine("a1", "x", "/admin")
        val dispatched = createService(enabled = false)
            .sendAdminNotifications(mapOf(pt.adcca.model.AdminNotificationKind.WAITLIST to listOf(line)))

        assertEquals(false, dispatched)
        verify(sesClient, never()).sendEmail(any<SendEmailRequest>())
    }

    @Test
    fun `sendPaymentCredited emails the parent and the club`() {
        val sent = captureSent()
        val parent = createParent()

        createService().sendPaymentCredited(
            createInvoice(parent), parent, BigDecimal("45.00"), "MULTIBANCO", "100001", "a fatura já estava paga",
        )

        assertEquals(2, sent.allValues.size)
        val toParent = sent.allValues.first { it.destination().toAddresses().contains("maria@test.com") }
        assertTrue(toParent.html.contains("crédito na sua conta"))
        assertTrue(toParent.html.contains("45.00"))
        val toClub = sent.allValues.first { it.destination().toAddresses().contains("info@adcca.pt") }
        assertTrue(toClub.html.contains("100001"))
        assertTrue(toClub.html.contains("a fatura já estava paga"))
    }

    @Test
    fun `the payment email shows the Multibanco box and the due date`() {
        val sent = captureSent()
        val parent = createParent()
        val invoice = createInvoice(parent).apply { dueDate = LocalDate.of(2026, 11, 16) }

        createService().sendPaymentEmail(invoice, parent, notice("https://pinpay.pt/x", multibanco = true))

        val html = sent.firstValue.html
        assertTrue(html.contains("12537"), html)
        assertTrue(html.contains("598 026 190"), html)
        assertTrue(html.contains("16/12/2026"), html)
        assertTrue(html.contains("16/11/2026"), html)
        assertTrue(html.contains("Pagar com MB WAY"), html)
        assertTrue(html.contains("2026/7"), html)
    }

    @Test
    fun `with invoices on our page the payment email has one Pagar button, before the reference`() {
        val sent = captureSent()
        val parent = createParent()
        val page = "https://adcca.pt/pagar/abc"

        createService().sendPaymentEmail(
            createInvoice(parent), parent, notice(mbwayLink = null, multibanco = true, pageUrl = page),
        )

        val html = sent.firstValue.html
        assertTrue(html.contains("href=\"$page\""), html)
        assertTrue(html.contains(">Pagar</a>"), html)
        assertFalse(html.contains("Pagar com MB WAY"), html)
        assertTrue(html.indexOf(page) < html.indexOf("598 026 190"), html)
    }

    @Test
    fun `the payment email carries the note PDF as an attachment when there is one`() {
        val sent = captureSent()
        val parent = createParent()

        createService().sendPaymentEmail(
            createInvoice(parent), parent, notice("https://pinpay.pt/x", pdf = byteArrayOf(1, 2, 3)),
        )

        val attachment = sent.firstValue.message.attachments().single()
        assertEquals("Nota_de_Pagamento_2026_7.pdf", attachment.fileName())
        assertArrayEquals(byteArrayOf(1, 2, 3), attachment.rawContent().asByteArray())
    }

    @Test
    fun `the payment email goes out plain when the PDF is missing`() {
        val sent = captureSent()
        val parent = createParent()

        createService().sendPaymentEmail(createInvoice(parent), parent, notice("https://pinpay.pt/x"))

        assertFalse(sent.firstValue.message.hasAttachments())
    }

    @Test
    fun `sendPaymentReminder omits the pay button when the invoice has no pay link`() {
        val sent = captureSent()
        val parent = createParent()

        assertTrue(createService().sendPaymentReminder(createInvoice(parent), parent, notice(null)))

        assertEquals("ADCCA - Lembrete de pagamento Outubro 2026", sent.firstValue.subject)
        assertFalse(sent.firstValue.html.contains("Efetuar pagamento"))
    }

    @Test
    fun `sendReceiptEmail sends the receipt confirmation`() {
        val sent = captureSent()
        val parent = createParent()

        createService().sendReceiptEmail(createInvoice(parent), parent)

        assertEquals("ADCCA - Confirmação de pagamento Outubro 2026", sent.firstValue.subject)
        assertTrue(sent.firstValue.html.contains("Valor pago: <span>45.00</span> EUR"))
    }

    // --- Transactions ---

    @Test
    fun `inside a read-write transaction the email waits for the commit`() {
        val sent = captureSent()
        val parent = createParent()
        TransactionSynchronizationManager.initSynchronization()
        try {
            createService().sendReceiptEmail(createInvoice(parent), parent)
            verify(sesClient, never()).sendEmail(any<SendEmailRequest>())

            TransactionSynchronizationManager.getSynchronizations().forEach { it.afterCommit() }

            assertEquals(1, sent.allValues.size)
        } finally {
            TransactionSynchronizationManager.clearSynchronization()
        }
    }

    @Test
    fun `an email from a rolled-back transaction is never sent`() {
        captureSent()
        val parent = createParent()
        TransactionSynchronizationManager.initSynchronization()
        try {
            createService().sendReceiptEmail(createInvoice(parent), parent)

            TransactionSynchronizationManager.getSynchronizations()
                .forEach { it.afterCompletion(TransactionSynchronization.STATUS_ROLLED_BACK) }

            verify(sesClient, never()).sendEmail(any<SendEmailRequest>())
        } finally {
            TransactionSynchronizationManager.clearSynchronization()
        }
    }

    @Test
    fun `inside a read-only transaction the email is sent at once`() {
        val sent = captureSent()
        val parent = createParent()
        TransactionSynchronizationManager.initSynchronization()
        TransactionSynchronizationManager.setCurrentTransactionReadOnly(true)
        try {
            createService().sendReceiptEmail(createInvoice(parent), parent)

            assertEquals(1, sent.allValues.size)
        } finally {
            TransactionSynchronizationManager.setCurrentTransactionReadOnly(false)
            TransactionSynchronizationManager.clearSynchronization()
        }
    }

    // --- Escaping ---

    @Test
    fun `user supplied values are HTML-escaped in the body and decoded in the subject`() {
        val sent = captureSent()
        val parent = createParent(name = "<script>alert(1)</script>")

        createService().sendWaitlistOpening(parent, "Rui & Ana", "Futsal", "2026/2027")

        val request = sent.firstValue
        assertEquals("ADCCA - Vaga disponível para Rui & Ana", request.subject)
        assertTrue(request.html.contains("&lt;script&gt;alert(1)&lt;/script&gt;"))
        assertFalse(request.html.contains("<script>"))
        assertTrue(request.html.contains("Rui &amp; Ana"))
    }

    @Test
    fun `sendContactFormEmail escapes the anonymous message and keeps the subject format`() {
        val sent = captureSent()
        val request = ContactRequest(
            name = "João",
            email = null,
            phone = "912345678",
            subject = "Inscrições",
            message = "<img src=x onerror=alert(1)>",
        )

        createService().sendContactFormEmail(request)

        val email = sent.firstValue
        assertEquals("info@adcca.pt", email.destination().toAddresses().single())
        assertEquals("[Inscrições] Mensagem de João", email.subject)
        assertTrue(email.html.contains("&lt;img src=x onerror=alert(1)&gt;"))
        assertTrue(email.html.contains("—"))
        assertTrue(email.replyToAddresses().isEmpty())
    }

    @Test
    fun `sendContactFormEmail replies to the visitor when they left an email`() {
        val sent = captureSent()
        val request = ContactRequest(
            name = "Ana",
            email = "ana@example.com",
            phone = "912345678",
            subject = "Candidatura: Treinador",
            message = "Treino voleibol há 3 anos.",
        )

        createService().sendContactFormEmail(request)

        val email = sent.firstValue
        assertEquals("info@adcca.pt", email.destination().toAddresses().single())
        assertEquals("[Candidatura: Treinador] Mensagem de Ana", email.subject)
        assertEquals(listOf("ana@example.com"), email.replyToAddresses())
    }

    // --- Layout ---

    @Test
    fun `every email is wrapped in the shared layout with logo and footer`() {
        val sent = captureSent()

        createService().sendOtpVerification("maria@test.com", "123456", 10)

        val html = sent.firstValue.html
        assertEquals("ADCCA - Código de verificação: 123456", sent.firstValue.subject)
        assertTrue(html.contains("src=\"https://assets.example.com/images/email/logo-adcca.png\""))
        assertTrue(html.contains("Associação Desportiva Colégio Caldinhas"))
        assertTrue(html.contains("123456"))
    }

    // --- Other transactional emails ---

    @Test
    fun `sendBirthdayEmail renders parent athlete and age`() {
        val sent = captureSent()
        val parent = createParent()
        val athlete = createAthlete(parent, LocalDate.of(2014, 8, 4))

        createService().sendBirthdayEmail(athlete, LocalDate.of(2026, 8, 4))

        val request = sent.firstValue
        assertEquals("ADCCA - Feliz aniversário, Tomás Silva!", request.subject)
        assertEquals(parent.email, request.destination().toAddresses().single())
        assertTrue(request.html.contains("Maria Silva"))
        assertTrue(request.html.contains("<span>12</span> anos"))
    }

    @Test
    fun `sendCcRenewalRequest asks for the new CC with reply-to the contact address`() {
        val sent = captureSent()
        val athlete = createAthlete(createParent(), LocalDate.of(2014, 8, 4)).apply {
            ccValidity = LocalDate.of(2026, 11, 20)
        }

        val dispatched = createService().sendCcRenewalRequest(athlete, today = LocalDate.of(2026, 10, 14))

        assertTrue(dispatched)
        val request = sent.firstValue
        assertEquals("ADCCA - Cartão de Cidadão de Tomás Silva", request.subject)
        assertEquals(athlete.parent.email, request.destination().toAddresses().single())
        assertEquals(listOf("info@adcca.pt"), request.replyToAddresses())
        assertTrue(request.html.contains("expira a <strong>20/11/2026</strong>"))
        assertTrue(request.html.contains("mailto:info@adcca.pt"))
    }

    @Test
    fun `sendCcRenewalRequest says expired for a past validity`() {
        val sent = captureSent()
        val athlete = createAthlete(createParent(), LocalDate.of(2014, 8, 4)).apply {
            ccValidity = LocalDate.of(2026, 10, 1)
        }

        createService().sendCcRenewalRequest(athlete, today = LocalDate.of(2026, 10, 14))

        assertTrue(sent.firstValue.html.contains("expirou a <strong>01/10/2026</strong>"))
    }

    @Test
    fun `sendCcRenewalRequest returns false when disabled`() {
        val athlete = createAthlete(createParent(), LocalDate.of(2014, 8, 4)).apply {
            ccValidity = LocalDate.of(2026, 11, 20)
        }

        assertFalse(createService(enabled = false).sendCcRenewalRequest(athlete))
        verify(sesClient, never()).sendEmail(any<SendEmailRequest>())
    }

    @Test
    fun `sendEnrollmentConfirmation renders activities as a list`() {
        val sent = captureSent()

        createService().sendEnrollmentConfirmation(
            createParent(), "Tomás Silva", listOf("Futsal - Petizes", "Voleibol - Minis"), "2026/2027",
        )

        assertTrue(sent.firstValue.html.contains("<li>Futsal - Petizes</li>"))
        assertTrue(sent.firstValue.html.contains("<li>Voleibol - Minis</li>"))
    }

    @Test
    fun `sendEnrollmentWithWaitlist lists the confirmed and the waitlisted activities apart`() {
        val sent = captureSent()

        createService().sendEnrollmentWithWaitlist(
            createParent(), "Tomás", listOf("Futsal - Petizes"), listOf("Xadrez (lista de espera, posição 2)"), "2026/2027",
        )

        assertTrue(sent.firstValue.html.contains("<li>Futsal - Petizes</li>"))
        assertTrue(sent.firstValue.html.contains("Em lista de espera"))
        assertTrue(sent.firstValue.html.contains("<li>Xadrez (lista de espera, posição 2)</li>"))
    }

    @Test
    fun `sendWaitlistReceived says nothing is confirmed yet`() {
        val sent = captureSent()

        createService().sendWaitlistReceived(createParent(), "Tomás", listOf("Futsal (posição 3)"), "2026/2027")

        assertEquals("ADCCA - Tomás em lista de espera", sent.firstValue.subject)
        assertTrue(sent.firstValue.html.contains("<li>Futsal (posição 3)</li>"))
        assertTrue(sent.firstValue.html.contains("lista de espera"))
    }

    @Test
    fun `sendEnrollmentConfirmation does nothing when disabled`() {
        createService(enabled = false).sendEnrollmentConfirmation(createParent(), "Tomás", listOf("Futsal"), "2026/2027")

        verify(sesClient, never()).sendEmail(any<SendEmailRequest>())
    }

    @Test
    fun `sendEnrollmentChanges only shows the sections that changed`() {
        val sent = captureSent()

        createService().sendEnrollmentChanges(createParent(), "Tomás", listOf("Futsal"), emptyList(), "2026/2027")

        assertEquals("ADCCA - Alteração de inscrição de Tomás", sent.firstValue.subject)
        assertTrue(sent.firstValue.html.contains("Atividades adicionadas"))
        assertFalse(sent.firstValue.html.contains("Atividades removidas"))
    }

    @Test
    fun `sendEnrollmentChanges lists the invoices the change cancelled`() {
        val sent = captureSent()

        createService().sendEnrollmentChanges(
            createParent(), "Tomás", emptyList(), listOf("Futsal"), "2026/2027",
            listOf(CancelledInvoice("2026-11", BigDecimal.ZERO), CancelledInvoice("2026-10", BigDecimal("5.00"))),
        )

        val html = sent.firstValue.html
        assertTrue(html.contains("Faturas anuladas"))
        assertTrue(html.indexOf("Outubro 2026") in 0 until html.indexOf("Novembro 2026"))
        assertTrue(html.contains("5.00"))
    }

    @Test
    fun `sendEnrollmentChanges leaves out the cancelled invoices section when there are none`() {
        val sent = captureSent()

        createService().sendEnrollmentChanges(createParent(), "Tomás", emptyList(), listOf("Futsal"), "2026/2027")

        assertFalse(sent.firstValue.html.contains("Faturas anuladas"))
    }

    @Test
    fun `sendEnrollmentChanges does nothing when nothing changed`() {
        createService().sendEnrollmentChanges(createParent(), "Tomás", emptyList(), emptyList(), "2026/2027")

        verify(sesClient, never()).sendEmail(any<SendEmailRequest>())
    }

    @Test
    fun `sendWaitlistOpening includes the season`() {
        val sent = captureSent()

        createService().sendWaitlistOpening(createParent(), "Tomás Silva", "Futsal - Petizes", "2026/2027")

        assertTrue(sent.firstValue.html.contains("Futsal - Petizes"))
        assertTrue(sent.firstValue.html.contains("para a época"))
    }

    private fun sendColonias(change: ColoniasChange, refund: java.math.BigDecimal? = null) =
        createService().sendColoniasPlace(
            email = "maria@test.com",
            parentName = "Maria",
            change = change,
            childName = "João",
            editionName = "Semana 1",
            startDate = java.time.LocalDate.of(2027, 7, 19),
            endDate = java.time.LocalDate.of(2027, 7, 23),
            amount = java.math.BigDecimal("130.00"),
            billingMonth = "2027-07",
            refund = refund,
        )

    @Test
    fun `the Colónias confirmation shows the dates and the month of its invoice`() {
        val sent = captureSent()

        sendColonias(ColoniasChange.CONFIRMED)

        assertEquals("ADCCA - Confirmação de inscrição nas Colónias", sent.firstValue.subject)
        val html = sent.firstValue.html
        assertTrue(html.contains("19/07/2027 a 23/07/2027"))
        assertTrue(html.contains("julho de 2027"))
        assertFalse(html.contains("próxima fatura mensal"))
    }

    @Test
    fun `a Colónias waiting list, a freed place and a paid cancellation each get their email`() {
        val sent = captureSent()

        sendColonias(ColoniasChange.WAITLISTED)
        sendColonias(ColoniasChange.PROMOTED)
        sendColonias(ColoniasChange.CANCELLED, refund = java.math.BigDecimal("130.00"))

        assertEquals(
            listOf(
                "ADCCA - Lista de espera das Colónias",
                "ADCCA - Vaga nas Colónias",
                "ADCCA - Cancelamento da inscrição nas Colónias",
            ),
            sent.allValues.map { it.subject },
        )
        assertTrue(sent.allValues[2].html.contains("devolver-lhe <strong>130,00 €</strong>"))
    }

    @Test
    fun `the Colónias email does not throw when SES fails`() {
        whenever(sesClient.sendEmail(any<SendEmailRequest>())).thenThrow(RuntimeException("SES connection timeout"))

        sendColonias(ColoniasChange.CONFIRMED)
    }

    @Test
    fun `the Férias email lists the days and shows the amount once, in the payment box`() {
        val sent = captureSent()

        createService().sendFeriasBooking(
            email = "maria@test.com",
            parentName = "Maria",
            change = FeriasChange.CONFIRMED,
            editionName = "Natal 2026/2027",
            children = listOf(FeriasEmailChild("Pedro", listOf("Semana de 21 dez.: seg. 21"), emptyList(), false)),
            payments = listOf(
                FeriasEmailPayment("Pedro", "150,00 €", "21/12/2026", "12537", "598 026 190", null, null, noteNumber = null),
            ),
            refund = null,
            attachment = null,
        )

        val html = sent.firstValue.html
        assertTrue(html.contains("<li>Semana de 21 dez.: seg. 21</li>"))
        assertEquals(1, Regex("150,00 €").findAll(html).count())
        assertTrue(html.contains("21/12/2026"))
        assertFalse(html.contains("EUR EUR"))
    }

    @Test
    fun `a Férias email whose billing failed says the payment follows, never that nothing is owed`() {
        val sent = captureSent()

        createService().sendFeriasBooking(
            email = "maria@test.com",
            parentName = "Maria",
            change = FeriasChange.CONFIRMED,
            editionName = "Natal 2026/2027",
            children = listOf(FeriasEmailChild("Pedro", listOf("Semana de 21 dez.: seg. 21"), emptyList(), false)),
            payments = emptyList(),
            refund = null,
            attachment = null,
            paymentToFollow = true,
        )

        val html = sent.firstValue.html
        assertTrue(html.contains("Os dados de pagamento seguem num próximo email."))
        assertFalse(html.contains("Não há nada a pagar"))
    }

    @Test
    fun `sendEquipmentConfirmation renders items list`() {
        val sent = captureSent()

        createService().sendEquipmentConfirmation(
            createParent(),
            "Tomás Silva",
            EquipmentEmailLines(
                kits = listOf(
                    EquipmentEmailKit(
                        "Kit Futsal",
                        listOf(EquipmentEmailLine("Camisola jogo", "8", 1), EquipmentEmailLine("Calções jogo", "8", 1)),
                    ),
                ),
                extras = listOf(EquipmentEmailLine("T-shirt treino", null, 2)),
            ),
        )

        val html = sent.firstValue.html
        assertTrue(html.contains("Kit Futsal"))
        assertTrue(html.contains("Camisola jogo — tamanho 8 × 1"))
        assertTrue(html.contains("Outros artigos"))
        assertTrue(html.contains("T-shirt treino × 2"))
    }

    @Test
    fun `sendEquipmentPickupReady returns true once sent`() {
        val sent = captureSent()

        assertTrue(createService().sendEquipmentPickupReady("coach@test.com", "Rui", EquipmentEmailLines(emptyList(), listOf(EquipmentEmailLine("Bola", null, 1)))))

        assertEquals("coach@test.com", sent.firstValue.destination().toAddresses().single())
        assertTrue(sent.firstValue.html.contains("Bola × 1"))
    }

    // --- SES v2 request shape ---

    /**
     * Guards the SES v1 -> v2 migration: every transactional send funnels through the single
     * private sendEmail(), so one representative dispatch must produce a well-formed sesv2
     * SendEmailRequest — from address, single destination, and a UTF-8 HTML simple content body.
     */
    @Test
    fun `sendEmail builds a well-formed SES v2 request with sender, destination and UTF-8 HTML body`() {
        val sent = captureSent()
        val parent = createParent()

        createService().sendPaymentEmail(createInvoice(parent), parent, notice("https://pay.link/parity"))

        val request = sent.firstValue
        assertEquals("noreply@adcca.pt", request.fromEmailAddress())
        assertEquals(parent.email, request.destination().toAddresses().single())
        assertEquals("UTF-8", request.message.subject().charset())
        assertEquals("UTF-8", request.message.body().html().charset())
    }

    // --- Receipt PDF attachment ---

    @Test
    fun `the receipt goes out as a PDF attached to the usual email`() {
        val sent = captureSent()
        val parent = createParent()
        val pdf = "%PDF-1.7 fake-receipt-bytes".toByteArray()

        createService().sendReceiptEmailWithPdf(createInvoice(parent), parent, pdf, "2025/3081")

        val request = sent.firstValue
        assertEquals("noreply@adcca.pt", request.fromEmailAddress())
        assertEquals(parent.email, request.destination().toAddresses().single())
        assertTrue(request.html.contains(parent.name), request.html)
        val attachment = request.message.attachments().single()
        assertEquals("Recibo_2025_3081.pdf", attachment.fileName())
        assertEquals("application/pdf", attachment.contentType())
        assertArrayEquals(pdf, attachment.rawContent().asByteArray())
        // Left out, SES sends the file as 7-bit text and the PDF does not open.
        assertEquals(AttachmentContentTransferEncoding.BASE64, attachment.contentTransferEncoding())
    }

    @Test
    fun `sendReceiptEmailWithPdf does nothing when disabled`() {
        val parent = createParent()

        createService(enabled = false).sendReceiptEmailWithPdf(createInvoice(parent), parent, "pdf".toByteArray(), "2025/0001")

        verify(sesClient, never()).sendEmail(any<SendEmailRequest>())
    }
}
