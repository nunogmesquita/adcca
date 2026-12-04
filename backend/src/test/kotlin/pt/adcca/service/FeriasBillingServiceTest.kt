package pt.adcca.service

import java.math.BigDecimal
import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.anyOrNull
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.eq
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.model.FeriasDesportivasEdition
import pt.adcca.model.FeriasDesportivasEnrollment
import pt.adcca.model.FeriasDesportivasEnrollmentStatus
import pt.adcca.model.FeriasDesportivasType
import pt.adcca.model.CampRefund
import pt.adcca.model.CampRefundSource
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.FeriasDesportivasEnrollmentRepository
import pt.adcca.repository.CampRefundRepository
import pt.adcca.repository.InvoiceLineItemRepository
import pt.adcca.repository.InvoiceRepository

class FeriasBillingServiceTest {

    private val enrollmentRepository = mock<FeriasDesportivasEnrollmentRepository>()
    private val lineRepository = mock<InvoiceLineItemRepository>()
    private val invoiceRepository = mock<InvoiceRepository>()
    private val refundRepository = mock<CampRefundRepository>()
    private val creditService = mock<ParentCreditService>()
    private val instruments = mock<PaymentInstrumentService>()
    private val cancellation = mock<InvoiceCancellationService>()
    private val delivery = mock<InvoiceDeliveryService>()
    private val notices = mock<PaymentNoticeService>()

    /** Today is 1 December 2026. */
    private val clock = Clock.fixed(Instant.parse("2026-12-01T10:00:00Z"), ZoneOffset.UTC)

    private val service = FeriasBillingService(
        enrollmentRepository, lineRepository, invoiceRepository, refundRepository,
        InvoiceRecalculator(creditService, instruments), cancellation, delivery, notices, clock,
    )

    private val parent = Parent(name = "Maria", email = "m@t.com", relation = ParentRelation.MAE)
        .apply { id = UUID.randomUUID() }
    private val edition = FeriasDesportivasEdition(
        name = "Natal 2026/2027",
        type = FeriasDesportivasType.CHRISTMAS,
        startDate = LocalDate.of(2026, 12, 21),
        endDate = LocalDate.of(2027, 1, 1),
        season = "2026/2027",
    ).apply { id = UUID.randomUUID() }
    private val booking = FeriasDesportivasEnrollment(
        edition = edition,
        parent = parent,
        childName = "João",
        childBirthDate = LocalDate.of(2016, 1, 1),
        totalAmount = BigDecimal("100.00"),
        billingMonth = "2026-12",
    ).apply { id = UUID.randomUUID() }
    private val lines = mutableListOf<InvoiceLineItem>()

    @BeforeEach
    fun setUp() {
        whenever(enrollmentRepository.findByIdForUpdate(booking.id!!)).thenReturn(booking)
        whenever(lineRepository.findByFeriasDesportivasEnrollmentId(booking.id!!)).thenAnswer { lines.toList() }
        whenever(invoiceRepository.save(any<Invoice>())).thenAnswer { call ->
            (call.arguments[0] as Invoice).also { invoice ->
                if (invoice.id == null) invoice.id = UUID.randomUUID()
                invoice.lineItems.forEach { if (it !in lines) lines.add(it) }
            }
        }
        whenever(invoiceRepository.saveAndFlush(any<Invoice>())).thenAnswer { it.arguments[0] }
        whenever(delivery.issue(any(), anyOrNull())).thenAnswer { call ->
            (call.arguments[0] as Invoice).status = InvoiceStatus.SENT
            null
        }
    }

    private fun billed(amount: String, status: InvoiceStatus): Invoice {
        val invoice = Invoice(
            parent = parent, referenceMonth = "2026-12", grossAmount = BigDecimal(amount),
            netAmount = BigDecimal(amount), status = status, offCycle = true,
        ).apply { id = UUID.randomUUID() }
        val line = InvoiceLineItem(
            invoice = invoice, feriasDesportivasEnrollment = booking, description = "Férias",
            amount = BigDecimal(amount), type = LineItemType.FERIAS_DESPORTIVAS,
        )
        invoice.lineItems.add(line)
        lines.add(line)
        return invoice
    }

    @Test
    fun `a new booking gets its own invoice due on the edition's first day, with no account credit`() {
        val outcome = service.bill(booking.id!!)

        val invoice = outcome.invoiceToPay!!
        assertEquals(0, BigDecimal("100.00").compareTo(invoice.netAmount))
        assertEquals(0, BigDecimal.ZERO.compareTo(invoice.creditApplied))
        verify(delivery).issue(any(), eq(LocalDate.of(2026, 12, 21)))
        verify(creditService, never()).applyToInvoice(any(), any(), any())
        assertEquals(FeriasDesportivasEnrollmentStatus.INVOICED, booking.status)
    }

    @Test
    fun `a booking made days before the edition gets a few days to pay`() {
        edition.startDate = LocalDate.of(2026, 12, 2)
        service.bill(booking.id!!)
        verify(delivery).issue(any(), eq(LocalDate.of(2026, 12, 4)))
    }

    @Test
    fun `days added to an unpaid booking raise its invoice and send it again`() {
        val invoice = billed("60.00", InvoiceStatus.SENT)

        val outcome = service.bill(booking.id!!)

        assertEquals(invoice, outcome.invoiceToPay)
        assertEquals(0, BigDecimal("100.00").compareTo(invoice.netAmount))
        verify(instruments).supersedePending(invoice)
        verify(delivery).issue(eq(invoice), any())
    }

    @Test
    fun `days added to a paid booking are asked for on a new invoice`() {
        billed("60.00", InvoiceStatus.PAID)

        val outcome = service.bill(booking.id!!)

        assertEquals(0, BigDecimal("40.00").compareTo(outcome.invoiceToPay!!.netAmount))
        assertEquals("Férias Desportivas Natal 2026/2027 - João (dias acrescentados)",
            outcome.invoiceToPay!!.lineItems.single().description)
    }

    @Test
    fun `days removed from an unpaid booking lower its invoice`() {
        val invoice = billed("130.00", InvoiceStatus.SENT)

        val outcome = service.bill(booking.id!!)

        assertEquals(0, BigDecimal("100.00").compareTo(invoice.netAmount))
        assertEquals(0, outcome.refund.signum())
        verify(refundRepository, never()).save(any<CampRefund>())
    }

    @Test
    fun `a cancelled unpaid booking cancels its invoice quietly`() {
        val invoice = billed("100.00", InvoiceStatus.SENT)
        booking.status = FeriasDesportivasEnrollmentStatus.CANCELLED

        val outcome = service.bill(booking.id!!)

        assertNull(outcome.invoiceToPay)
        verify(cancellation).cancel(invoice.id!!, notify = false)
    }

    @Test
    fun `what was paid and is no longer owed becomes a refund to make by hand`() {
        billed("100.00", InvoiceStatus.PAID)
        booking.status = FeriasDesportivasEnrollmentStatus.CANCELLED

        val outcome = service.bill(booking.id!!)

        assertEquals(0, BigDecimal("100.00").compareTo(outcome.refund))
        val refund = argumentCaptor<CampRefund>().also { verify(refundRepository).save(it.capture()) }.firstValue
        assertEquals("Inscrição cancelada depois de paga", refund.reason)
    }

    @Test
    fun `fewer days on a paid booking with an unpaid supplement lower the supplement first`() {
        billed("60.00", InvoiceStatus.PAID)
        val supplement = billed("40.00", InvoiceStatus.SENT)
        booking.totalAmount = BigDecimal("50.00")

        val outcome = service.bill(booking.id!!)

        verify(cancellation).cancel(supplement.id!!, notify = false)
        assertEquals(0, BigDecimal("10.00").compareTo(outcome.refund))
    }

    private val refunds = mutableListOf<CampRefund>()

    private fun refunded(amount: String, done: Boolean = false, source: CampRefundSource = CampRefundSource.REDUCTION) =
        CampRefund(
            feriasEnrollment = booking, source = source, amount = BigDecimal(amount), reason = "x",
            refundedAt = if (done) Instant.parse("2026-11-30T10:00:00Z") else null,
        ).also { refunds.add(it) }

    private fun stubRefunds() {
        whenever(refundRepository.findByFeriasEnrollmentId(booking.id!!)).thenAnswer { refunds.toList() }
        whenever(refundRepository.save(any<CampRefund>())).thenAnswer { call ->
            (call.arguments[0] as CampRefund).also { if (it !in refunds) refunds.add(it) }
        }
        whenever(refundRepository.delete(any<CampRefund>())).thenAnswer { refunds.remove(it.arguments[0]); null }
    }

    @Test
    fun `a second cut to a paid booking only refunds the new difference`() {
        stubRefunds()
        billed("100.00", InvoiceStatus.PAID)
        refunded("20.00")
        booking.totalAmount = BigDecimal("60.00")

        val outcome = service.bill(booking.id!!)

        assertEquals(0, BigDecimal("20.00").compareTo(outcome.refund))
        assertEquals(listOf("20.00", "20.00"), refunds.map { it.amount.toPlainString() })
    }

    @Test
    fun `cancelling after a refund only gives back what is left`() {
        stubRefunds()
        billed("100.00", InvoiceStatus.PAID)
        refunded("20.00", done = true)
        booking.status = FeriasDesportivasEnrollmentStatus.CANCELLED

        val outcome = service.bill(booking.id!!)

        assertEquals(0, BigDecimal("80.00").compareTo(outcome.refund))
    }

    @Test
    fun `a day put back before its refund is made cancels the refund instead of charging`() {
        stubRefunds()
        billed("100.00", InvoiceStatus.PAID)
        refunded("20.00")

        val outcome = service.bill(booking.id!!)

        assertNull(outcome.invoiceToPay)
        assertEquals(emptyList<CampRefund>(), refunds)
        verify(delivery, never()).issue(any(), anyOrNull())
    }

    @Test
    fun `a day put back after its refund was made is charged again`() {
        stubRefunds()
        billed("100.00", InvoiceStatus.PAID)
        refunded("20.00", done = true)

        val outcome = service.bill(booking.id!!)

        assertEquals(0, BigDecimal("20.00").compareTo(outcome.invoiceToPay!!.netAmount))
    }

    @Test
    fun `a payment on a dead reference does not count against what the booking is billed`() {
        stubRefunds()
        billed("100.00", InvoiceStatus.PAID)
        refunded("100.00", source = CampRefundSource.SUPERSEDED_PAYMENT)

        val outcome = service.bill(booking.id!!)

        assertNull(outcome.invoiceToPay)
        assertEquals(0, outcome.refund.signum())
        assertEquals(1, refunds.size)
    }

    @Test
    fun `the preview of a second cut counts the refund already owed`() {
        stubRefunds()
        billed("100.00", InvoiceStatus.PAID)
        refunded("20.00")

        val preview = service.preview(booking, BigDecimal("60.00"))

        assertEquals(0, BigDecimal("20.00").compareTo(preview.refund))
        assertEquals(0, BigDecimal.ZERO.compareTo(preview.newInvoice))
    }

    @Test
    fun `a booking whose billing failed shows what is left to settle, and a billed one doesn't`() {
        val other = FeriasDesportivasEnrollment(
            edition = edition, parent = parent, childName = "Ana", childBirthDate = LocalDate.of(2016, 1, 1),
            totalAmount = BigDecimal("80.00"), billingMonth = "2026-12",
        ).apply { id = UUID.randomUUID() }
        whenever(enrollmentRepository.findAll()).thenReturn(listOf(booking, other))
        whenever(lineRepository.feriasBilledByBooking()).thenReturn(listOf(arrayOf(other.id!!, BigDecimal("100.00"))))
        whenever(refundRepository.feriasReductionsByBooking()).thenReturn(listOf(arrayOf(other.id!!, BigDecimal("20.00"))))

        val gaps = service.gaps()

        assertEquals(listOf(booking), gaps.map { it.booking })
        assertEquals(0, BigDecimal("100.00").compareTo(gaps.single().toSettle))
        assertEquals(0, BigDecimal("100.00").compareTo(service.summary(booking).toSettle))
    }

    @Test
    fun `the summary lists the booking's payment notes, without the cancelled ones`() {
        val paid = billed("60.00", InvoiceStatus.PAID)
        billed("100.00", InvoiceStatus.CANCELLED)
        val unpaid = billed("40.00", InvoiceStatus.SENT)

        assertEquals(listOf(paid.id, unpaid.id), service.summary(booking).invoiceIds)
    }

    @Test
    fun `a waitlisted booking is not billed`() {
        booking.waitlisted = true
        service.bill(booking.id!!)
        verify(delivery, never()).issue(any(), anyOrNull())
    }

    @Test
    fun `siblings booked together share one invoice with a line each`() {
        val sister = FeriasDesportivasEnrollment(
            edition = edition,
            parent = parent,
            childName = "Ana",
            childBirthDate = LocalDate.of(2017, 1, 1),
            totalAmount = BigDecimal("50.00"),
            billingMonth = "2026-12",
        ).apply { id = UUID.randomUUID() }
        whenever(enrollmentRepository.findByIdForUpdate(sister.id!!)).thenReturn(sister)
        whenever(lineRepository.findByFeriasDesportivasEnrollmentId(sister.id!!)).thenReturn(emptyList())

        val outcomes = service.billTogether(listOf(booking.id!!, sister.id!!))

        val invoice = outcomes[booking.id]!!.invoiceToPay!!
        assertEquals(invoice, outcomes[sister.id]!!.invoiceToPay)
        assertEquals(2, invoice.lineItems.size)
        assertEquals(0, BigDecimal("150.00").compareTo(invoice.netAmount))
        verify(delivery).issue(eq(invoice), any())
    }
}
