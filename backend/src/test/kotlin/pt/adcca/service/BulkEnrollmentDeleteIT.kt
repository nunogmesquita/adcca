package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.eq
import org.mockito.kotlin.times
import org.mockito.kotlin.verify
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.context.bean.override.mockito.MockitoBean
import pt.adcca.IntegrationTestBase
import pt.adcca.error.Messages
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
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentRepository

/**
 * The admin's bulk delete of enrollments, against a real database: each submission goes in its own
 * transaction and each parent hears once about the invoices the whole batch cancelled.
 */
class BulkEnrollmentDeleteIT : IntegrationTestBase() {

    @Autowired private lateinit var bulkDeleter: BulkDeleter
    @Autowired private lateinit var adminEnrollmentService: AdminEnrollmentService
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var enrollmentRepository: EnrollmentRepository
    @Autowired private lateinit var invoiceRepository: InvoiceRepository

    @MockitoBean
    private lateinit var emailService: EmailService

    private val season = "2026/2027"

    private fun parent(name: String) = parentRepository.save(
        Parent(name = name, email = "$name-${System.nanoTime()}@test.com", phone = "912000000", relation = ParentRelation.MAE),
    )

    private fun enrolledSubmission(parent: Parent, activity: Activity): Pair<EnrollmentSubmission, Enrollment> {
        val athlete = athleteRepository.save(
            Athlete(name = "Atleta ${parent.name}", birthDate = LocalDate.of(2016, 3, 15), gender = Gender.M, parent = parent),
        )
        val submission = submissionRepository.save(
            EnrollmentSubmission(athlete = athlete, parent = parent, season = season, consentCancel = true, consentData = true),
        )
        val enrollment = enrollmentRepository.save(
            Enrollment(submission = submission, athlete = athlete, activity = activity, status = EnrollmentStatus.ACTIVE),
        )
        return submission to enrollment
    }

    /** An invoice of [month] that only bills [enrollment], so deleting it leaves nothing to pay. */
    private fun billOnly(parent: Parent, enrollment: Enrollment, month: String, status: InvoiceStatus = InvoiceStatus.SENT) {
        val invoice = Invoice(
            parent = parent,
            referenceMonth = month,
            grossAmount = BigDecimal("30.00"),
            netAmount = BigDecimal("30.00"),
            status = status,
        )
        invoice.lineItems += InvoiceLineItem(
            invoice = invoice,
            enrollment = enrollment,
            description = "Futsal",
            amount = BigDecimal("30.00"),
            type = LineItemType.MONTHLY_FEE,
        )
        invoiceRepository.save(invoice)
    }

    @Test
    fun `each parent gets one email for every invoice the batch cancelled, and a paid one stays`() {
        val activity = activityRepository.save(
            Activity(sport = "Futsal", level = "PETIZES", season = season, price = BigDecimal("30.00"), location = "Pavilhão"),
        )
        val ana = parent("Ana")
        val rui = parent("Rui")
        val (anaFirst, anaFirstEnrollment) = enrolledSubmission(ana, activity)
        val (anaSecond, anaSecondEnrollment) = enrolledSubmission(ana, activity)
        val (ruiOnly, ruiEnrollment) = enrolledSubmission(rui, activity)
        val (ruiPaid, ruiPaidEnrollment) = enrolledSubmission(rui, activity)
        billOnly(ana, anaFirstEnrollment, "2026-09")
        billOnly(ana, anaSecondEnrollment, "2026-10")
        billOnly(rui, ruiEnrollment, "2026-09")
        billOnly(rui, ruiPaidEnrollment, "2026-10", InvoiceStatus.PAID)

        val result = bulkDeleter.deleteAll(
            listOf(anaFirst.id!!, anaSecond.id!!, ruiOnly.id!!, ruiPaid.id!!),
            adminEnrollmentService::deleteAdminEnrollment,
        )

        assertEquals(listOf(anaFirst.id, anaSecond.id, ruiOnly.id), result.deleted)
        assertEquals(listOf(ruiPaid.id), result.failed.map { it.id })
        assertEquals(Messages.ENROLLMENT_PAID_CANCEL_FIRST, result.failed.single().message)
        assertEquals(1, submissionRepository.count())

        val anaInvoices = argumentCaptor<List<CancelledInvoice>>()
        verify(emailService).sendInvoicesCancelled(eq(ana.email), eq("Ana"), anaInvoices.capture())
        assertEquals(listOf("2026-09", "2026-10"), anaInvoices.firstValue.map { it.referenceMonth }.sorted())
        val ruiInvoices = argumentCaptor<List<CancelledInvoice>>()
        verify(emailService).sendInvoicesCancelled(eq(rui.email), eq("Rui"), ruiInvoices.capture())
        assertEquals(listOf("2026-09"), ruiInvoices.firstValue.map { it.referenceMonth })
        verify(emailService, times(2)).sendInvoicesCancelled(any(), any(), any())
    }
}
