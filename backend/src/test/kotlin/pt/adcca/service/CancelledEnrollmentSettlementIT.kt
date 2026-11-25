package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.eq
import org.mockito.kotlin.verify
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.context.bean.override.mockito.MockitoBean
import pt.adcca.IntegrationTestBase
import pt.adcca.controller.dto.InvoiceAdjustment
import pt.adcca.controller.dto.InvoiceAdjustmentAction
import pt.adcca.error.BadRequestException
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository

class CancelledEnrollmentSettlementIT : IntegrationTestBase() {

    @Autowired private lateinit var service: CancelledEnrollmentSettlementService
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var enrollmentRepository: EnrollmentRepository
    @Autowired private lateinit var invoiceRepository: InvoiceRepository
    @Autowired private lateinit var seasonRepository: SeasonRepository

    @MockitoBean
    private lateinit var emailService: EmailService

    private class Fixture(val enrollment: Enrollment, val invoice: Invoice)

    private fun cancelledEnrollment(
        cancelledAt: Instant = Instant.now(),
        invoiceMonth: String = java.time.YearMonth.now().toString(),
        invoiceStatus: InvoiceStatus = InvoiceStatus.SENT,
    ): Fixture {
        val parent = parentRepository.saveAndFlush(
            Parent(name = "P", email = "settle-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
        )
        val athlete = athleteRepository.saveAndFlush(
            Athlete(name = "Settle ${System.nanoTime()}", birthDate = LocalDate.of(2015, 1, 1), gender = Gender.M, parent = parent),
        )
        val activity = activityRepository.saveAndFlush(
            Activity(sport = "Futsal", level = "S${System.nanoTime()}", season = "2026/2027", price = BigDecimal("30.00"), location = "Pav"),
        )
        val submission = submissionRepository.saveAndFlush(
            EnrollmentSubmission(athlete = athlete, parent = parent, season = "2026/2027", consentCancel = true, consentData = true),
        )
        val enrollment = enrollmentRepository.saveAndFlush(
            Enrollment(submission = submission, athlete = athlete, activity = activity, status = EnrollmentStatus.CANCELLED)
                .apply { this.cancelledAt = cancelledAt },
        )
        val invoice = Invoice(
            parent = parent, referenceMonth = invoiceMonth, grossAmount = BigDecimal("30.00"),
            netAmount = BigDecimal("30.00"), status = invoiceStatus,
        )
        invoice.lineItems.add(
            InvoiceLineItem(
                invoice = invoice, enrollment = enrollment, description = "Futsal",
                amount = BigDecimal("30.00"), type = LineItemType.MONTHLY_FEE,
            ),
        )
        return Fixture(enrollment, invoiceRepository.saveAndFlush(invoice))
    }

    @Test
    fun `an invoice from the month of the cancellation still carries the charges`() {
        val fixture = cancelledEnrollment()

        val pending = service.pending(fixture.enrollment.id!!)

        assertEquals(listOf(fixture.invoice.id.toString()), pending.map { it.invoiceId })
        assertEquals(BigDecimal("30.00"), pending.single().enrollmentAmount)
        assertEquals(
            listOf(InvoiceAdjustmentAction.KEEP, InvoiceAdjustmentAction.DISABLE, InvoiceAdjustmentAction.CHANGE_VALUE),
            pending.single().allowedActions,
        )
    }

    @Test
    fun `a paid invoice may be kept or credited, not edited`() {
        val fixture = cancelledEnrollment(invoiceStatus = InvoiceStatus.PAID)

        val pending = service.pending(fixture.enrollment.id!!)

        assertEquals(
            listOf(InvoiceAdjustmentAction.KEEP, InvoiceAdjustmentAction.CREDIT),
            pending.single().allowedActions,
        )
    }

    @Test
    fun `invoices before the cancellation month or already cancelled need nothing`() {
        val before = cancelledEnrollment(invoiceMonth = java.time.YearMonth.now().minusMonths(2).toString())
        val cancelled = cancelledEnrollment(invoiceStatus = InvoiceStatus.CANCELLED)

        assertTrue(service.pending(before.enrollment.id!!).isEmpty())
        assertTrue(service.pending(cancelled.enrollment.id!!).isEmpty())
    }

    @Test
    fun `settling applies the decision and closes the enrollment's settlement`() {
        val fixture = cancelledEnrollment()

        service.settle(
            fixture.enrollment.id!!,
            listOf(InvoiceAdjustment(fixture.invoice.id!!, InvoiceAdjustmentAction.DISABLE)),
        )

        val enrollment = enrollmentRepository.findById(fixture.enrollment.id!!).get()
        assertNotNull(enrollment.billingSettledAt)
        assertEquals(BigDecimal("0.00"), invoiceRepository.findById(fixture.invoice.id!!).get().netAmount)
        assertTrue(service.awaitingSettlement("2026/2027").none { it.id == enrollment.id })
    }

    @Test
    fun `settling an invoice down to zero cancels it and tells the parent once`() {
        val fixture = cancelledEnrollment()
        val second = Invoice(
            parent = fixture.invoice.parent, referenceMonth = java.time.YearMonth.now().plusMonths(1).toString(),
            grossAmount = BigDecimal("30.00"), netAmount = BigDecimal("30.00"), status = InvoiceStatus.SENT,
        )
        second.lineItems.add(
            InvoiceLineItem(
                invoice = second, enrollment = fixture.enrollment, description = "Futsal",
                amount = BigDecimal("30.00"), type = LineItemType.MONTHLY_FEE,
            ),
        )
        invoiceRepository.saveAndFlush(second)

        service.settle(
            fixture.enrollment.id!!,
            listOf(
                InvoiceAdjustment(fixture.invoice.id!!, InvoiceAdjustmentAction.DISABLE),
                InvoiceAdjustment(second.id!!, InvoiceAdjustmentAction.CHANGE_VALUE, BigDecimal.ZERO),
            ),
        )

        assertEquals(InvoiceStatus.CANCELLED, invoiceRepository.findById(fixture.invoice.id!!).get().status)
        assertEquals(InvoiceStatus.CANCELLED, invoiceRepository.findById(second.id!!).get().status)
        val cancelled = argumentCaptor<List<CancelledInvoice>>()
        verify(emailService).sendInvoicesCancelled(eq(fixture.invoice.parent.email), eq("P"), cancelled.capture())
        assertEquals(
            listOf(fixture.invoice.referenceMonth, second.referenceMonth),
            cancelled.firstValue.map { it.referenceMonth }.sorted(),
        )
    }

    @Test
    fun `keeping the invoice also closes the settlement`() {
        val fixture = cancelledEnrollment()

        service.settle(fixture.enrollment.id!!, emptyList())

        assertNotNull(enrollmentRepository.findById(fixture.enrollment.id!!).get().billingSettledAt)
        assertEquals(BigDecimal("30.00"), invoiceRepository.findById(fixture.invoice.id!!).get().netAmount)
    }

    @Test
    fun `a settled enrollment cannot be settled again`() {
        val fixture = cancelledEnrollment()
        service.settle(fixture.enrollment.id!!, emptyList())

        org.junit.jupiter.api.Assertions.assertThrows(pt.adcca.error.ConflictException::class.java) {
            service.settle(
                fixture.enrollment.id!!,
                listOf(InvoiceAdjustment(fixture.invoice.id!!, InvoiceAdjustmentAction.DISABLE)),
            )
        }
        assertEquals(BigDecimal("30.00"), invoiceRepository.findById(fixture.invoice.id!!).get().netAmount)
    }

    @Test
    fun `the same invoice cannot get two decisions in one settlement`() {
        val fixture = cancelledEnrollment()

        org.junit.jupiter.api.Assertions.assertThrows(BadRequestException::class.java) {
            service.settle(
                fixture.enrollment.id!!,
                listOf(
                    InvoiceAdjustment(fixture.invoice.id!!, InvoiceAdjustmentAction.CHANGE_VALUE, BigDecimal("10.00")),
                    InvoiceAdjustment(fixture.invoice.id!!, InvoiceAdjustmentAction.CHANGE_VALUE, BigDecimal("5.00")),
                ),
            )
        }
    }

    @Test
    fun `an enrollment that was not cancelled has nothing to settle`() {
        val fixture = cancelledEnrollment()
        fixture.enrollment.status = EnrollmentStatus.ACTIVE
        enrollmentRepository.saveAndFlush(fixture.enrollment)

        org.junit.jupiter.api.Assertions.assertThrows(BadRequestException::class.java) {
            service.pending(fixture.enrollment.id!!)
        }
        assertNull(enrollmentRepository.findById(fixture.enrollment.id!!).get().billingSettledAt)
    }

    @Test
    fun `awaiting settlement lists only this season's unsettled cancellations with invoices to settle`() {
        seasonRepository.findAll().filter { it.isActive }.forEach { it.isActive = false; seasonRepository.saveAndFlush(it) }
        val season = seasonRepository.findByName("2026/2027").orElseGet { seasonRepository.saveAndFlush(Season(name = "2026/2027")) }
        season.isActive = true
        seasonRepository.saveAndFlush(season)
        val open = cancelledEnrollment()
        val settled = cancelledEnrollment().also { it.enrollment.billingSettledAt = Instant.now(); enrollmentRepository.saveAndFlush(it.enrollment) }

        val ids = service.awaitingSettlement("2026/2027").map { it.id }

        assertTrue(open.enrollment.id in ids)
        assertTrue(settled.enrollment.id !in ids)
    }
}
