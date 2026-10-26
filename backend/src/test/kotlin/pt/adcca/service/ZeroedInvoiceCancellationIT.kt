package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import java.time.YearMonth
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.eq
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.context.bean.override.mockito.MockitoBean
import pt.adcca.IntegrationTestBase
import pt.adcca.controller.dto.ArchiveAthleteRequest
import pt.adcca.controller.dto.EnrollmentInvoiceAdjustments
import pt.adcca.controller.dto.InvoiceAdjustment
import pt.adcca.controller.dto.InvoiceAdjustmentAction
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

/**
 * Cancelling an enrollment or archiving an athlete cancels the invoices the admin's decisions leave
 * at zero, and tells the parent about them in the one "Alteração de inscrição" email.
 */
class ZeroedInvoiceCancellationIT : IntegrationTestBase() {

    @Autowired private lateinit var adminEnrollmentService: AdminEnrollmentService
    @Autowired private lateinit var athleteLifecycleService: AthleteLifecycleService
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var enrollmentRepository: EnrollmentRepository
    @Autowired private lateinit var invoiceRepository: InvoiceRepository

    @MockitoBean
    private lateinit var emailService: EmailService

    private val season = "2026/2027"
    private val thisMonth = YearMonth.now().toString()
    private val nextMonth = YearMonth.now().plusMonths(1).toString()

    @BeforeEach
    fun activeSeason() {
        seasonRepository.save(Season(name = season, isActive = true))
    }

    @Test
    fun `cancelling an enrollment cancels the invoices left at zero and lists them in the change email`() {
        val parent = parent()
        val athlete = athlete(parent)
        val enrollment = enroll(athlete, activity("Futsal"))
        val zeroed = invoice(parent, thisMonth, enrollment)
        val stillOwed = invoice(parent, nextMonth, enrollment, extra = BigDecimal("10.00"))

        adminEnrollmentService.cancelEnrollment(
            enrollment.id!!,
            listOf(
                InvoiceAdjustment(zeroed.id!!, InvoiceAdjustmentAction.DISABLE),
                InvoiceAdjustment(stillOwed.id!!, InvoiceAdjustmentAction.DISABLE),
            ),
        )

        assertEquals(InvoiceStatus.CANCELLED, invoiceRepository.findById(zeroed.id!!).get().status)
        assertEquals(InvoiceStatus.SENT, invoiceRepository.findById(stillOwed.id!!).get().status)
        val cancelled = argumentCaptor<List<CancelledInvoice>>()
        verify(emailService).sendEnrollmentChanges(
            any(), eq(athlete.name), eq(emptyList()), any(), eq(season), cancelled.capture(),
        )
        assertEquals(listOf(thisMonth), cancelled.firstValue.map { it.referenceMonth })
        verify(emailService, never()).sendInvoicesCancelled(any(), any(), any())
    }

    @Test
    fun `cancelling an enrollment that leaves nothing at zero sends the change email without invoices`() {
        val parent = parent()
        val athlete = athlete(parent)
        val enrollment = enroll(athlete, activity("Futsal"))
        val invoice = invoice(parent, thisMonth, enrollment)

        adminEnrollmentService.cancelEnrollment(
            enrollment.id!!,
            listOf(InvoiceAdjustment(invoice.id!!, InvoiceAdjustmentAction.CHANGE_VALUE, BigDecimal("12.00"))),
        )

        assertEquals(InvoiceStatus.SENT, invoiceRepository.findById(invoice.id!!).get().status)
        verify(emailService).sendEnrollmentChanges(any(), any(), any(), any(), any(), eq(emptyList()))
        verify(emailService, never()).sendInvoicesCancelled(any(), any(), any())
    }

    @Test
    fun `archiving lists every invoice its cancellations left at zero in the one change email`() {
        val parent = parent()
        val athlete = athlete(parent)
        val futsal = enroll(athlete, activity("Futsal"))
        val chess = enroll(athlete, activity("Xadrez"))
        val october = invoice(parent, thisMonth, futsal)
        val november = invoice(parent, nextMonth, chess)

        athleteLifecycleService.archive(
            athlete.id!!,
            ArchiveAthleteRequest(
                listOf(
                    EnrollmentInvoiceAdjustments(futsal.id!!, listOf(InvoiceAdjustment(october.id!!, InvoiceAdjustmentAction.DISABLE))),
                    EnrollmentInvoiceAdjustments(
                        chess.id!!,
                        listOf(InvoiceAdjustment(november.id!!, InvoiceAdjustmentAction.CHANGE_VALUE, BigDecimal.ZERO)),
                    ),
                ),
            ),
        )

        assertEquals(InvoiceStatus.CANCELLED, invoiceRepository.findById(october.id!!).get().status)
        assertEquals(InvoiceStatus.CANCELLED, invoiceRepository.findById(november.id!!).get().status)
        val cancelled = argumentCaptor<List<CancelledInvoice>>()
        verify(emailService).sendEnrollmentChanges(
            any(), eq(athlete.name), eq(emptyList()), any(), eq(season), cancelled.capture(),
        )
        assertEquals(listOf(thisMonth, nextMonth), cancelled.firstValue.map { it.referenceMonth }.sorted())
        verify(emailService, never()).sendInvoicesCancelled(any(), any(), any())
    }

    private fun parent(): Parent = parentRepository.saveAndFlush(
        Parent(name = "P", email = "zeroed-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
    )

    private fun athlete(parent: Parent): Athlete = athleteRepository.saveAndFlush(
        Athlete(name = "Atleta ${System.nanoTime()}", birthDate = LocalDate.of(2015, 1, 1), gender = Gender.M, parent = parent),
    )

    private fun activity(sport: String): Activity = activityRepository.saveAndFlush(
        Activity(sport = sport, level = "L${System.nanoTime()}", season = season, price = BigDecimal("30.00"), location = "Pav"),
    )

    private fun enroll(athlete: Athlete, activity: Activity): Enrollment {
        val submission = submissionRepository.saveAndFlush(
            EnrollmentSubmission(athlete = athlete, parent = athlete.parent, season = season, consentCancel = true, consentData = true),
        )
        return enrollmentRepository.saveAndFlush(
            Enrollment(submission = submission, athlete = athlete, activity = activity, status = EnrollmentStatus.ACTIVE),
        )
    }

    /** A sent invoice of [month] billing [enrollment] 30 €, plus [extra] € of something else. */
    private fun invoice(parent: Parent, month: String, enrollment: Enrollment, extra: BigDecimal = BigDecimal.ZERO): Invoice {
        val total = BigDecimal("30.00").add(extra)
        val invoice = Invoice(parent = parent, referenceMonth = month, grossAmount = total, netAmount = total, status = InvoiceStatus.SENT)
        invoice.lineItems += InvoiceLineItem(
            invoice = invoice, enrollment = enrollment, description = "Mensalidade",
            amount = BigDecimal("30.00"), type = LineItemType.MONTHLY_FEE,
        )
        if (extra.signum() != 0) {
            invoice.lineItems += InvoiceLineItem(
                invoice = invoice, description = "Seguro", amount = extra, type = LineItemType.INSURANCE,
            )
        }
        return invoiceRepository.saveAndFlush(invoice)
    }
}
