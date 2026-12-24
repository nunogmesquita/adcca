package pt.adcca.service

import java.io.File
import java.math.BigDecimal
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

/**
 * Renders every email template with representative data. Guards against a template that fails to
 * render (which [EmailRenderer] would otherwise only log at send time) and writes each result to
 * target/email-previews/ so the layout can be checked in a browser.
 */
class EmailTemplatesPreviewTest {

    private val renderer = testEmailRenderer()

    private val invoiceVars = mapOf(
        "parentName" to "Maria Silva",
        "month" to "Outubro 2026",
        "netAmount" to "45.00",
        "creditApplied" to "5.00",
        "lineItems" to listOf(
            lineItem("Futsal - PETIZES (Tomás)", "30.00"),
            lineItem("Seguro - Futsal (Tomás)", "20.00"),
        ),
        "payLink" to "https://pay.example.com/abc",
        "dueDate" to "16/11/2026",
        "noteNumber" to "2026/7",
        "mbEntity" to "12537",
        "mbReference" to "598 026 190",
        "mbValidUntil" to "16/12/2026",
    )

    private val shopVars = mapOf(
        "buyerName" to "Ana Costa",
        "orderNumber" to "L-0012",
        "orderPath" to "/loja/encomenda/abc",
        "extras" to listOf(EquipmentEmailLine("Cachecol", null, 2), EquipmentEmailLine("Gorro", "M", 1)),
        "total" to "32,00 €",
        "contactEmail" to "info@adcca.pt",
    )

    private val fixtures: Map<String, Map<String, Any?>> = mapOf(
        EmailService.TEMPLATE_SHOP_ORDER_PAID to shopVars,
        EmailService.TEMPLATE_SHOP_ORDER_REFERENCE to shopVars + mapOf(
            "mbEntity" to "12537",
            "mbReference" to "598 026 190",
            "mbValidUntil" to "27/12/2026",
        ),
        EmailService.TEMPLATE_SHOP_ORDER_CANCELLED to shopVars + mapOf("owed" to "32,00 €"),
        EmailService.TEMPLATE_SHOP_PAYMENT_OWED_BACK to shopVars + mapOf(
            "owed" to "32,00 €",
            "reason" to "a encomenda já estava paga",
        ),
        EmailService.TEMPLATE_PAYMENT_NOTIFICATION to invoiceVars,
        EmailService.TEMPLATE_PAYMENT_REMINDER to invoiceVars,
        EmailService.TEMPLATE_EMAIL_CHANGE_RESULT to mapOf(
            "parentName" to "Maria Silva",
            "newEmail" to "maria.nova@exemplo.pt",
            "applied" to true,
            "toNewAddress" to true,
            "reason" to null,
        ),
        EmailService.TEMPLATE_PAYMENT_RECEIPT to invoiceVars,
        EmailService.TEMPLATE_INVOICE_CANCELLED to invoiceVars,
        EmailService.TEMPLATE_INVOICES_CANCELLED to mapOf(
            "parentName" to "Maria Silva",
            "months" to listOf("Setembro 2026", "Outubro 2026"),
            "creditRestored" to "5.00",
        ),
        EmailService.TEMPLATE_PAYMENT_CREDITED to mapOf(
            "parentName" to "Maria Silva",
            "month" to "Outubro 2026",
            "amount" to "45.00",
            "reason" to "a fatura já estava paga",
        ),
        EmailService.TEMPLATE_PAYMENT_CREDITED_CLUB to mapOf(
            "parentName" to "Maria Silva",
            "parentEmail" to "maria@exemplo.pt",
            "month" to "Outubro 2026",
            "invoiceId" to "11111111-1111-1111-1111-111111111111",
            "amount" to "45.00",
            "method" to "MULTIBANCO",
            "orderId" to "100001",
            "reason" to "a fatura já estava paga",
        ),
        EmailService.TEMPLATE_ENROLLMENT_CONFIRMATION to mapOf(
            "parentName" to "Maria Silva", "athleteName" to "Tomás Silva", "season" to "2026/2027",
            "activities" to listOf("Futsal - Petizes", "Voleibol - Minis"),
            "waitlisted" to listOf("Xadrez - Iniciação (lista de espera, posição 2)"),
        ),
        EmailService.TEMPLATE_WAITLIST_RECEIVED to mapOf(
            "parentName" to "Maria Silva", "athleteName" to "Tomás Silva", "season" to "2026/2027",
            "waitlisted" to listOf("Futsal - Petizes (posição 3)"),
        ),
        EmailService.TEMPLATE_ENROLLMENT_CHANGES to mapOf(
            "parentName" to "Maria Silva", "athleteName" to "Tomás Silva", "season" to "2026/2027",
            "added" to listOf("Xadrez"), "removed" to listOf("Futsal - Petizes"),
            "cancelledMonths" to listOf("Novembro 2026"), "creditRestored" to "5.00",
        ),
        EmailService.TEMPLATE_COLONIAS_PLACE to mapOf(
            "parentName" to "Maria Silva", "change" to "CONFIRMED", "childName" to "João Silva",
            "editionName" to "Colónias Semana 1", "dates" to "20/07/2026 a 24/07/2026",
            "amount" to "130,00 €", "billingMonth" to "julho de 2026", "refund" to null,
        ),
        EmailService.TEMPLATE_FERIAS_BOOKING to mapOf(
            "parentName" to "Maria Silva", "change" to "CONFIRMED", "editionName" to "Natal 2026/2027",
            "children" to listOf(
                FeriasEmailChild(
                    "Pedro Silva",
                    weeks = listOf("Semana de 21 dez.: seg. 21, ter. 22, qua. 23"),
                    waitingWeeks = listOf("Semana de 28 dez.: seg. 28"),
                    cancelled = false,
                ),
            ),
            "payments" to listOf(
                FeriasEmailPayment(
                    "Pedro Silva", "150,00 €", "21/12/2026", "12537", "598 026 190", "20/01/2027",
                    "https://example.com/mbway", noteNumber = "2026/7",
                ),
                FeriasEmailPayment(
                    "Rita Silva", "120,00 €", "21/12/2026", "12537", "598 026 191", "20/01/2027",
                    "https://example.com/pagar/abc", ownPage = true, noteNumber = "2026/8",
                ),
            ),
            "refund" to null,
        ),
        EmailService.TEMPLATE_EQUIPMENT_CONFIRMATION to mapOf(
            "parentName" to "Maria Silva", "athleteName" to "Tomás Silva",
            "items" to listOf("T-shirt jogo x2", "Calções x1"),
        ),
        EmailService.TEMPLATE_EQUIPMENT_PICKUP_READY to mapOf(
            "recipientName" to "Maria Silva", "items" to listOf("T-shirt jogo x2", "Calções x1"),
        ),
        EmailService.TEMPLATE_OTP_VERIFICATION to mapOf("code" to "482913", "ttlMinutes" to 10L),
        EmailService.TEMPLATE_BIRTHDAY_CONGRATULATIONS to mapOf(
            "parentName" to "Maria Silva", "athleteName" to "Tomás Silva", "athleteAge" to 12,
        ),
        EmailService.TEMPLATE_WAITLIST_OPENING to mapOf(
            "parentName" to "Maria Silva", "athleteName" to "Tomás Silva",
            "activity" to "Futsal - Petizes", "season" to "2026/2027",
        ),
        EmailService.TEMPLATE_CO_GUARDIAN_ADDED to mapOf("parentName" to "Rui Costa", "athleteName" to "Tomás"),
        EmailService.TEMPLATE_CC_RENEWAL_REQUEST to mapOf(
            "parentName" to "Maria Silva", "athleteName" to "Tomás Silva", "ccValidity" to "20/11/2026",
            "expired" to false, "contactEmail" to "info@adcca.pt",
        ),
        EmailService.TEMPLATE_ADMIN_NOTIFICATIONS to mapOf(
            "total" to 3,
            "sections" to listOf(
                mapOf(
                    "title" to "Possíveis atletas duplicados",
                    "lines" to listOf(
                        pt.adcca.service.notifications.NotificationLine(
                            "d1", "Tomás Silva e Tomás M. Silva podem ser a mesma pessoa", "/admin/atletas/d1",
                        ),
                    ),
                ),
                mapOf(
                    "title" to "Filhos de educadores por confirmar",
                    "lines" to listOf(
                        pt.adcca.service.notifications.NotificationLine(
                            "a1", "Ana Costa (EE Rui Costa)", "/admin/atletas/a1",
                        ),
                        pt.adcca.service.notifications.NotificationLine(
                            "a2", "Pedro Lopes (EE Maria Lopes)", "/admin/atletas/a2",
                        ),
                    ),
                ),
            ),
        ),
        EmailService.TEMPLATE_CONTACT_FORM to mapOf(
            "formSubject" to "Inscrições", "name" to "João Costa", "phone" to "912345678",
            "email" to "joao@example.com", "subject" to "Inscrições",
            "message" to "Bom dia,\nGostaria de saber os horários do futsal.\nObrigado",
        ),
    )

    @Test
    fun `every template file has a fixture`() {
        val templateDir = File(javaClass.classLoader.getResource("templates/email")!!.toURI())
        val templates = templateDir.listFiles()!!.map { it.nameWithoutExtension }.toSet() - NON_EMAIL_TEMPLATES

        assertEquals(templates, fixtures.keys)
    }

    @Test
    fun `every template renders with subject, layout and no unresolved expressions`() {
        val outDir = File("target/email-previews").apply { mkdirs() }

        fixtures.forEach { (template, vars) ->
            val email = renderer.render(template, vars)
            assertNotNull(email, "$template failed to render")
            email!!
            File(outDir, "$template.html").writeText(email.html)
            assertFalse(email.subject.isBlank(), "$template has an empty subject")
            assertFalse(email.html.contains("\${"), "$template has an unresolved expression")
            assertFalse(Regex("\\sth:[a-z]").containsMatchIn(email.html), "$template has an unprocessed th: attribute")
            assertFalse(email.html.contains("{{"), "$template still has a legacy {{placeholder}}")
        }
    }

    @Test
    fun `an invoice paid on our page has one Pagar button before the reference`() {
        val vars = invoiceVars + mapOf("payLink" to "https://example.com/pagar/abc", "ownPage" to true)

        val html = renderer.render(EmailService.TEMPLATE_PAYMENT_NOTIFICATION, vars)!!.html

        File("target/email-previews").apply { mkdirs() }.resolve("payment-notification-own-page.html").writeText(html)
        assertFalse(html.contains("Pagar com MB WAY"), html)
        assertTrue(html.indexOf(">Pagar</a>") in 0..html.indexOf("598 026 190"), html)
    }

    /** Stands in for InvoiceLineItem: the template only reads description and netAmount. */
    data class LineItemRow(val description: String, val netAmount: BigDecimal)

    private fun lineItem(description: String, amount: String) = LineItemRow(description, BigDecimal(amount))

    companion object {
        /** Shared building blocks, not emails on their own. */
        private val NON_EMAIL_TEMPLATES = setOf("layout", "fragments")
    }
}
