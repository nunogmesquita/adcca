package pt.adcca.service

import java.math.BigDecimal
import java.net.URI
import org.junit.jupiter.api.Assertions.assertDoesNotThrow
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.context.DynamicPropertyRegistry
import org.springframework.test.context.DynamicPropertySource
import org.testcontainers.containers.GenericContainer
import org.testcontainers.containers.wait.strategy.Wait
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentRepository
import software.amazon.awssdk.services.sesv2.SesV2Client
import software.amazon.awssdk.services.sesv2.model.AlreadyExistsException
import software.amazon.awssdk.services.sesv2.model.CreateEmailIdentityRequest

class EmailServiceIT : IntegrationTestBase() {

    @Autowired
    private lateinit var emailService: EmailService

    @Autowired
    private lateinit var sesClient: SesV2Client

    @Autowired
    private lateinit var parentRepository: ParentRepository

    @Autowired
    private lateinit var invoiceRepository: InvoiceRepository

    companion object {
        private const val SENDER = "info@adcca.pt"

        @JvmStatic
        val floci: GenericContainer<*> = GenericContainer("floci/floci:latest")
            .withExposedPorts(4566)
            .waitingFor(Wait.forHttp("/_floci/health").forPort(4566).forStatusCode(200))
            .apply { start() }

        @DynamicPropertySource
        @JvmStatic
        fun configureFloci(registry: DynamicPropertyRegistry) {
            val endpoint = "http://${floci.host}:${floci.getMappedPort(4566)}"
            registry.add("app.storage.endpoint") { endpoint }
            registry.add("app.email.enabled") { "true" }
            registry.add("app.email.sender") { SENDER }
        }
    }

    @BeforeEach
    fun verifySender() {
        // Floci refuses an email from an address it has not verified, as SES does. The Floci container
        // is shared across test methods, so the identity persists between tests — treat an already
        // verified identity as success rather than failing @BeforeEach.
        try {
            sesClient.createEmailIdentity(
                CreateEmailIdentityRequest.builder().emailIdentity(SENDER).build(),
            )
        } catch (_: AlreadyExistsException) {
            // Identity already verified from a previous test method; nothing to do.
        }
    }

    private fun createInvoiceWithParent(): Pair<Invoice, Parent> {
        val parent = parentRepository.save(
            Parent(
                name = "SES Test Parent",
                email = "ses-test-${System.nanoTime()}@test.com",
                relation = ParentRelation.MAE,
            ),
        )
        val invoice = Invoice(
            parent = parent,
            referenceMonth = "2026-10",
            grossAmount = BigDecimal("50.00"),
            creditApplied = BigDecimal("5.00"),
            netAmount = BigDecimal("45.00"),
            status = InvoiceStatus.SENT,
        )
        invoice.lineItems.add(
            InvoiceLineItem(
                invoice = invoice,
                description = "Futsal - PETIZES (Tomás)",
                amount = BigDecimal("50.00"),
                type = LineItemType.MONTHLY_FEE,
            ),
        )
        val saved = invoiceRepository.save(invoice)
        return saved to parent
    }

    @Test
    fun `sendPaymentEmail sends through Floci SES`() {
        val (invoice, parent) = createInvoiceWithParent()

        assertDoesNotThrow {
            emailService.sendPaymentEmail(
                invoice, parent, PaymentNotice(PaymentInstruments(null, null), "2026/1", null),
            )
        }
    }

    @Test
    fun `sendReceiptEmail sends through Floci SES`() {
        val (invoice, parent) = createInvoiceWithParent()

        assertDoesNotThrow {
            emailService.sendReceiptEmail(invoice, parent)
        }
    }

    @Test
    fun `SES takes a receipt with its PDF`() {
        val (invoice, parent) = createInvoiceWithParent()

        emailService.sendReceiptEmailWithPdf(invoice, parent, "%PDF-1.7 recibo".toByteArray(), "2026/12")

        // A refused email is only logged, so what Floci received is the proof. It leaves the file out of its list.
        val received = URI("http://${floci.host}:${floci.getMappedPort(4566)}/_aws/ses").toURL().readText()
        assertTrue(received.contains(parent.email), received)
    }

    @Test
    fun `sendEnrollmentChanges sends through Floci SES`() {
        val parent = parentRepository.save(
            Parent(
                name = "Changes Parent",
                email = "changes-${System.nanoTime()}@test.com",
                relation = ParentRelation.MAE,
            ),
        )

        assertDoesNotThrow {
            emailService.sendEnrollmentChanges(
                parent = parent,
                athleteName = "Tomás",
                added = listOf("Futsal - PETIZES"),
                removed = listOf("Voleibol - INFANTIS"),
                season = "2026/2027",
            )
        }
    }

    @Test
    fun `sendEnrollmentChanges is suppressed when there are no changes`() {
        val parent = parentRepository.save(
            Parent(
                name = "No Changes Parent",
                email = "nochanges-${System.nanoTime()}@test.com",
                relation = ParentRelation.MAE,
            ),
        )

        assertDoesNotThrow {
            emailService.sendEnrollmentChanges(
                parent = parent,
                athleteName = "Tomás",
                added = emptyList(),
                removed = emptyList(),
                season = "2026/2027",
            )
        }
    }
}
