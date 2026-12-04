package pt.adcca.service

import java.math.BigDecimal
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.eq
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.controller.dto.InvoiceAdjustment
import pt.adcca.controller.dto.InvoiceAdjustmentAction
import pt.adcca.error.BadRequestException
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.model.ParentCredit
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.InvoiceLineItemRepository
import pt.adcca.repository.InvoiceRepository

@ExtendWith(MockitoExtension::class)
class InvoiceAdjustmentServiceTest {

    private val service by lazy {
        InvoiceAdjustmentService(
            invoiceRepository = invoiceRepository,
            invoiceLineItemRepository = invoiceLineItemRepository,
            parentCreditService = parentCreditService,
            invoiceCancellationService = invoiceCancellationService,
            invoiceRecalculator = InvoiceRecalculator(parentCreditService, paymentInstrumentService),
        )
    }

    @Mock
    private lateinit var invoiceRepository: InvoiceRepository

    @Mock
    private lateinit var invoiceLineItemRepository: InvoiceLineItemRepository

    @Mock
    private lateinit var parentCreditService: ParentCreditService

    @Mock
    private lateinit var paymentInstrumentService: PaymentInstrumentService

    @Mock
    private lateinit var invoiceCancellationService: InvoiceCancellationService

    private val parent = Parent(name = "Maria", email = "m@t.com", relation = ParentRelation.MAE)
        .apply { id = UUID.randomUUID() }
    private val activity = Activity(
        sport = "Futsal", level = "PETIZES", season = "2026/2027",
        price = BigDecimal("30.00"), location = "Pav",
    ).apply { id = UUID.randomUUID() }
    private val athlete = Athlete(
        name = "Tomás", birthDate = java.time.LocalDate.of(2015, 1, 1), gender = Gender.M, parent = parent,
    ).apply { id = UUID.randomUUID() }

    private fun enrollment(): Enrollment {
        val sub = EnrollmentSubmission(
            athlete = athlete, parent = parent, season = "2026/2027", consentCancel = true, consentData = true,
        )
        return Enrollment(submission = sub, athlete = athlete, activity = activity).apply { id = UUID.randomUUID() }
    }

    private fun invoiceWithEnrollmentItem(
        enrollment: Enrollment,
        status: InvoiceStatus,
        amount: BigDecimal = BigDecimal("30.00"),
    ): Invoice {
        val invoice = Invoice(
            parent = parent, referenceMonth = "2026-10",
            grossAmount = amount, netAmount = amount, status = status,
        ).apply { id = UUID.randomUUID() }
        invoice.lineItems.add(
            InvoiceLineItem(
                invoice = invoice, enrollment = enrollment,
                description = "Futsal", amount = amount, type = LineItemType.MONTHLY_FEE,
            ),
        )
        return invoice
    }

    @Test
    fun `no adjustments is a no-op`() {
        val result = service.applyForCancelledEnrollment(enrollment(), emptyList())
        assertEquals(0, result.size)
        verify(invoiceLineItemRepository, never()).findInvoicesForEnrollment(any())
    }

    @Test
    fun `DISABLE removes the enrollment line items and recomputes to zero`() {
        val enr = enrollment()
        val invoice = invoiceWithEnrollmentItem(enr, InvoiceStatus.SENT)
        whenever(invoiceLineItemRepository.findInvoicesForEnrollment(enr.id!!)).thenReturn(listOf(invoice))
        whenever(invoiceRepository.save(any<Invoice>())).thenAnswer { it.arguments[0] }

        service.applyForCancelledEnrollment(
            enr, listOf(InvoiceAdjustment(invoice.id!!, InvoiceAdjustmentAction.DISABLE)),
        )

        assertEquals(0, BigDecimal.ZERO.compareTo(invoice.grossAmount))
        assertEquals(0, BigDecimal.ZERO.compareTo(invoice.netAmount))
        assertEquals(0, invoice.lineItems.size)
        // Nothing is left to pay, so the invoice is cancelled as when the place is deleted.
        verify(invoiceCancellationService).cancel(invoice.id!!)
    }

    @Test
    fun `DISABLE keeps an invoice that still bills something else open`() {
        val enr = enrollment()
        val invoice = invoiceWithEnrollmentItem(enr, InvoiceStatus.SENT)
        invoice.lineItems.add(
            InvoiceLineItem(invoice = invoice, description = "Insurance", amount = BigDecimal("10.00"), type = LineItemType.INSURANCE),
        )
        whenever(invoiceLineItemRepository.findInvoicesForEnrollment(enr.id!!)).thenReturn(listOf(invoice))
        whenever(invoiceRepository.save(any<Invoice>())).thenAnswer { it.arguments[0] }

        service.applyForCancelledEnrollment(
            enr, listOf(InvoiceAdjustment(invoice.id!!, InvoiceAdjustmentAction.DISABLE)),
        )

        assertEquals(0, BigDecimal("10.00").compareTo(invoice.netAmount))
        verify(invoiceCancellationService, never()).cancel(any(), any())
    }

    @Test
    fun `CHANGE_VALUE to zero cancels the invoice`() {
        val enr = enrollment()
        val invoice = invoiceWithEnrollmentItem(enr, InvoiceStatus.OVERDUE)
        whenever(invoiceLineItemRepository.findInvoicesForEnrollment(enr.id!!)).thenReturn(listOf(invoice))
        whenever(invoiceRepository.save(any<Invoice>())).thenAnswer { it.arguments[0] }

        service.applyForCancelledEnrollment(
            enr, listOf(InvoiceAdjustment(invoice.id!!, InvoiceAdjustmentAction.CHANGE_VALUE, BigDecimal.ZERO)),
        )

        verify(invoiceCancellationService).cancel(invoice.id!!)
    }

    @Test
    fun `CHANGE_VALUE sets the new amount and recomputes`() {
        val enr = enrollment()
        val invoice = invoiceWithEnrollmentItem(enr, InvoiceStatus.OVERDUE, amount = BigDecimal("30.00"))
        whenever(invoiceLineItemRepository.findInvoicesForEnrollment(enr.id!!)).thenReturn(listOf(invoice))
        whenever(invoiceRepository.save(any<Invoice>())).thenAnswer { it.arguments[0] }

        service.applyForCancelledEnrollment(
            enr, listOf(InvoiceAdjustment(invoice.id!!, InvoiceAdjustmentAction.CHANGE_VALUE, BigDecimal("12.50"))),
        )

        assertEquals(0, BigDecimal("12.50").compareTo(invoice.netAmount))
        verify(invoiceCancellationService, never()).cancel(any(), any())
    }

    @Test
    fun `CHANGE_VALUE without amount is rejected`() {
        val enr = enrollment()
        val invoice = invoiceWithEnrollmentItem(enr, InvoiceStatus.SENT)
        whenever(invoiceLineItemRepository.findInvoicesForEnrollment(enr.id!!)).thenReturn(listOf(invoice))

        assertThrows(BadRequestException::class.java) {
            service.applyForCancelledEnrollment(
                enr, listOf(InvoiceAdjustment(invoice.id!!, InvoiceAdjustmentAction.CHANGE_VALUE)),
            )
        }
    }

    @Test
    fun `CREDIT on paid invoice issues a parent credit`() {
        val enr = enrollment()
        val invoice = invoiceWithEnrollmentItem(enr, InvoiceStatus.PAID)
        whenever(invoiceLineItemRepository.findInvoicesForEnrollment(enr.id!!)).thenReturn(listOf(invoice))
        whenever(parentCreditService.addCredit(eq(parent.id!!), eq(BigDecimal("30.00")), any()))
            .thenReturn(ParentCredit(parent = parent, amount = BigDecimal("30.00"), remaining = BigDecimal("30.00"), reason = "x"))

        val result = service.applyForCancelledEnrollment(
            enr, listOf(InvoiceAdjustment(invoice.id!!, InvoiceAdjustmentAction.CREDIT, BigDecimal("30.00"))),
        )

        verify(parentCreditService).addCredit(eq(parent.id!!), eq(BigDecimal("30.00")), any())
        assertEquals("30.00", result.single().creditIssued)
        // Paid invoice is never mutated.
        assertEquals(InvoiceStatus.PAID, invoice.status)
        assertEquals(0, BigDecimal("30.00").compareTo(invoice.netAmount))
    }

    @Test
    fun `DISABLE on a paid invoice is rejected`() {
        val enr = enrollment()
        val invoice = invoiceWithEnrollmentItem(enr, InvoiceStatus.PAID)
        whenever(invoiceLineItemRepository.findInvoicesForEnrollment(enr.id!!)).thenReturn(listOf(invoice))

        assertThrows(BadRequestException::class.java) {
            service.applyForCancelledEnrollment(
                enr, listOf(InvoiceAdjustment(invoice.id!!, InvoiceAdjustmentAction.DISABLE)),
            )
        }
    }

    @Test
    fun `CREDIT on an unpaid invoice is rejected`() {
        val enr = enrollment()
        val invoice = invoiceWithEnrollmentItem(enr, InvoiceStatus.SENT)
        whenever(invoiceLineItemRepository.findInvoicesForEnrollment(enr.id!!)).thenReturn(listOf(invoice))

        assertThrows(BadRequestException::class.java) {
            service.applyForCancelledEnrollment(
                enr, listOf(InvoiceAdjustment(invoice.id!!, InvoiceAdjustmentAction.CREDIT, BigDecimal("10.00"))),
            )
        }
    }

    @Test
    fun `adjustment for an invoice not carrying the enrollment is rejected`() {
        val enr = enrollment()
        whenever(invoiceLineItemRepository.findInvoicesForEnrollment(enr.id!!)).thenReturn(emptyList())

        assertThrows(BadRequestException::class.java) {
            service.applyForCancelledEnrollment(
                enr, listOf(InvoiceAdjustment(UUID.randomUUID(), InvoiceAdjustmentAction.DISABLE)),
            )
        }
    }

    @Test
    fun `KEEP leaves the invoice unchanged`() {
        val enr = enrollment()
        val invoice = invoiceWithEnrollmentItem(enr, InvoiceStatus.SENT)
        whenever(invoiceLineItemRepository.findInvoicesForEnrollment(enr.id!!)).thenReturn(listOf(invoice))

        service.applyForCancelledEnrollment(
            enr, listOf(InvoiceAdjustment(invoice.id!!, InvoiceAdjustmentAction.KEEP)),
        )

        assertEquals(0, BigDecimal("30.00").compareTo(invoice.netAmount))
        assertEquals(1, invoice.lineItems.size)
        verify(invoiceRepository, never()).save(any<Invoice>())
    }

    @Test
    fun `a cancelled invoice cannot be adjusted`() {
        val enr = enrollment()
        val invoice = invoiceWithEnrollmentItem(enr, InvoiceStatus.CANCELLED)
        whenever(invoiceLineItemRepository.findInvoicesForEnrollment(enr.id!!)).thenReturn(listOf(invoice))

        assertThrows(BadRequestException::class.java) {
            service.applyForCancelledEnrollment(
                enr, listOf(InvoiceAdjustment(invoice.id!!, InvoiceAdjustmentAction.CHANGE_VALUE, BigDecimal("5.00"))),
            )
        }
    }

    @Test
    fun `a credit cannot exceed what the enrollment was billed on that invoice`() {
        val enr = enrollment()
        val invoice = invoiceWithEnrollmentItem(enr, InvoiceStatus.PAID, amount = BigDecimal("30.00"))
        whenever(invoiceLineItemRepository.findInvoicesForEnrollment(enr.id!!)).thenReturn(listOf(invoice))

        assertThrows(BadRequestException::class.java) {
            service.applyForCancelledEnrollment(
                enr, listOf(InvoiceAdjustment(invoice.id!!, InvoiceAdjustmentAction.CREDIT, BigDecimal("500.00"))),
            )
        }
        verify(parentCreditService, never()).addCredit(any(), any(), any())
    }

    @Test
    fun `credit applied beyond the reduced total is returned to the parent`() {
        val enr = enrollment()
        val invoice = invoiceWithEnrollmentItem(enr, InvoiceStatus.SENT, amount = BigDecimal("30.00"))
        invoice.creditApplied = BigDecimal("20.00")
        invoice.netAmount = BigDecimal("10.00")
        whenever(invoiceLineItemRepository.findInvoicesForEnrollment(enr.id!!)).thenReturn(listOf(invoice))
        whenever(invoiceRepository.save(any<Invoice>())).thenAnswer { it.arguments[0] }

        service.applyForCancelledEnrollment(
            enr, listOf(InvoiceAdjustment(invoice.id!!, InvoiceAdjustmentAction.CHANGE_VALUE, BigDecimal("5.00"))),
        )

        // Gross 5.00 can absorb only 5.00 of the 20.00 credit; the other 15.00 goes back to the parent.
        assertEquals(0, BigDecimal("5.00").compareTo(invoice.creditApplied))
        assertEquals(0, BigDecimal.ZERO.compareTo(invoice.netAmount))
        verify(parentCreditService).releaseFromInvoice(eq(invoice), eq(BigDecimal("15.00")), any())
    }

    @Test
    fun `changing a sent invoice's amount supersedes its payment instruments`() {
        val enr = enrollment()
        val invoice = invoiceWithEnrollmentItem(enr, InvoiceStatus.SENT).apply { payLinkUrl = "https://pay/old" }
        whenever(invoiceLineItemRepository.findInvoicesForEnrollment(enr.id!!)).thenReturn(listOf(invoice))
        whenever(invoiceRepository.save(any<Invoice>())).thenAnswer { it.arguments[0] }

        service.applyForCancelledEnrollment(
            enr, listOf(InvoiceAdjustment(invoice.id!!, InvoiceAdjustmentAction.CHANGE_VALUE, BigDecimal("12.50"))),
        )

        // The old instruments charge the old amount, which the webhook would reject as a mismatch.
        assertEquals(null, invoice.payLinkUrl)
        verify(paymentInstrumentService).supersedePending(invoice)
    }

    // --- removeChargesBeforeDeletion ---

    @Test
    fun `deleting a place with a paid line is refused and nothing is touched`() {
        val enr = enrollment()
        val invoice = invoiceWithEnrollmentItem(enr, InvoiceStatus.PAID)

        val ex = assertThrows(pt.adcca.error.ConflictException::class.java) {
            service.removeChargesBeforeDeletion(invoice.lineItems.toList())
        }

        assertEquals(true, ex.message!!.contains("cancele a inscrição"))
        assertEquals(1, invoice.lineItems.size)
        verify(invoiceRepository, never()).saveAndFlush(any<Invoice>())
        verify(invoiceCancellationService, never()).cancel(any(), any())
    }

    @Test
    fun `deleting a place removes only its lines from an unpaid invoice and refreshes the payment link`() {
        val enr = enrollment()
        val invoice = invoiceWithEnrollmentItem(enr, InvoiceStatus.SENT, amount = BigDecimal("30.00"))
        invoice.payLinkUrl = "https://pay"
        val other = InvoiceLineItem(
            invoice = invoice, description = "Insurance", amount = BigDecimal("10.00"), type = LineItemType.INSURANCE,
        )
        invoice.lineItems.add(other)
        invoice.grossAmount = BigDecimal("40.00")
        invoice.netAmount = BigDecimal("40.00")
        val owned = invoice.lineItems.filter { it.enrollment != null }
        whenever(invoiceRepository.saveAndFlush(any<Invoice>())).thenAnswer { it.arguments[0] }

        service.removeChargesBeforeDeletion(owned)

        assertEquals(listOf(other), invoice.lineItems.toList())
        assertEquals(0, BigDecimal("10.00").compareTo(invoice.netAmount))
        assertEquals(null, invoice.payLinkUrl)
        verify(paymentInstrumentService).supersedePending(invoice)
        verify(invoiceCancellationService, never()).cancel(any(), any())
    }

    @Test
    fun `an invoice left at zero is cancelled so the parent is told`() {
        val enr = enrollment()
        val invoice = invoiceWithEnrollmentItem(enr, InvoiceStatus.OVERDUE)
        whenever(invoiceRepository.saveAndFlush(any<Invoice>())).thenAnswer { it.arguments[0] }

        service.removeChargesBeforeDeletion(invoice.lineItems.toList())

        verify(invoiceCancellationService).cancel(invoice.id!!, notify = true)
    }

    @Test
    fun `an invoice left at zero is cancelled without its own email when the caller already tells the parent`() {
        val enr = enrollment()
        val invoice = invoiceWithEnrollmentItem(enr, InvoiceStatus.SENT)
        whenever(invoiceRepository.saveAndFlush(any<Invoice>())).thenAnswer { it.arguments[0] }

        service.removeChargesBeforeDeletion(invoice.lineItems.toList(), notifyCancelled = false)

        verify(invoiceCancellationService).cancel(invoice.id!!, notify = false)
    }

    @Test
    fun `credit the removed lines had used goes back to the parent`() {
        val enr = enrollment()
        val invoice = invoiceWithEnrollmentItem(enr, InvoiceStatus.SENT, amount = BigDecimal("30.00"))
        invoice.creditApplied = BigDecimal("5.00")
        invoice.netAmount = BigDecimal("25.00")
        whenever(invoiceRepository.saveAndFlush(any<Invoice>())).thenAnswer { it.arguments[0] }

        service.removeChargesBeforeDeletion(invoice.lineItems.toList())

        verify(parentCreditService).releaseFromInvoice(eq(invoice), eq(BigDecimal("5.00")), any())
        verify(parentCreditService, never()).addCredit(any(), any(), any())
    }

    @Test
    fun `lines on a cancelled invoice are kept for the record but let go of the place`() {
        val enr = enrollment()
        val invoice = invoiceWithEnrollmentItem(enr, InvoiceStatus.CANCELLED)
        val lines = invoice.lineItems.toList()

        service.removeChargesBeforeDeletion(lines)

        assertEquals(null, lines.single().enrollment)
        verify(invoiceLineItemRepository).saveAll(lines)
        verify(invoiceCancellationService, never()).cancel(any(), any())
    }
}
