package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import java.time.YearMonth
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.context.bean.override.mockito.MockitoBean
import pt.adcca.IntegrationTestBase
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

/** Credit given back when invoices shrink or are cancelled is exactly what they used, never more. */
class CreditAllocationIT : IntegrationTestBase() {

    @Autowired private lateinit var adminEnrollmentService: AdminEnrollmentService
    @Autowired private lateinit var invoiceCancellationService: InvoiceCancellationService
    @Autowired private lateinit var parentCreditService: ParentCreditService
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

    @BeforeEach
    fun activeSeason() {
        seasonRepository.save(Season(name = season, isActive = true))
    }

    @Test
    fun `an invoice zeroed by an adjustment and auto-cancelled gives its credit back once`() {
        val parent = parent()
        val enrollment = enroll(athlete(parent))
        parentCreditService.addCredit(parent.id!!, BigDecimal("50.00"), "Pré-pagamento")
        val october = invoiceUsingCredit(parent, YearMonth.now().toString(), enrollment)

        adminEnrollmentService.cancelEnrollment(
            enrollment.id!!,
            listOf(InvoiceAdjustment(october.id!!, InvoiceAdjustmentAction.DISABLE)),
        )

        assertEquals(InvoiceStatus.CANCELLED, invoiceRepository.findById(october.id!!).get().status)
        assertEquals(0, BigDecimal("50.00").compareTo(parentCreditService.getAvailableBalance(parent.id!!)))
    }

    @Test
    fun `cancelling one of two invoices paid by one credit restores only its share`() {
        val parent = parent()
        val enrollment = enroll(athlete(parent))
        parentCreditService.addCredit(parent.id!!, BigDecimal("100.00"), "Pré-pagamento")
        val october = invoiceUsingCredit(parent, YearMonth.now().toString(), enrollment, total = BigDecimal("60.00"))
        val november = invoiceUsingCredit(parent, YearMonth.now().plusMonths(1).toString(), enrollment, total = BigDecimal("30.00"))
        assertEquals(0, BigDecimal("10.00").compareTo(parentCreditService.getAvailableBalance(parent.id!!)))

        invoiceCancellationService.cancel(november.id!!)
        assertEquals(0, BigDecimal("40.00").compareTo(parentCreditService.getAvailableBalance(parent.id!!)))

        invoiceCancellationService.cancel(october.id!!)
        assertEquals(0, BigDecimal("100.00").compareTo(parentCreditService.getAvailableBalance(parent.id!!)))
    }

    private fun parent(): Parent = parentRepository.saveAndFlush(
        Parent(name = "P", email = "credit-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
    )

    private fun athlete(parent: Parent): Athlete = athleteRepository.saveAndFlush(
        Athlete(name = "Atleta ${System.nanoTime()}", birthDate = LocalDate.of(2015, 1, 1), gender = Gender.M, parent = parent),
    )

    private fun enroll(athlete: Athlete): Enrollment {
        val activity = activityRepository.saveAndFlush(
            Activity(sport = "Futsal", level = "L${System.nanoTime()}", season = season, price = BigDecimal("30.00"), location = "Pav"),
        )
        val submission = submissionRepository.saveAndFlush(
            EnrollmentSubmission(athlete = athlete, parent = athlete.parent, season = season, consentCancel = true, consentData = true),
        )
        return enrollmentRepository.saveAndFlush(
            Enrollment(submission = submission, athlete = athlete, activity = activity, status = EnrollmentStatus.ACTIVE),
        )
    }

    /** A sent invoice of [month] billing [enrollment] [total], paid from the parent's credit as far as it goes. */
    private fun invoiceUsingCredit(
        parent: Parent,
        month: String,
        enrollment: Enrollment,
        total: BigDecimal = BigDecimal("50.00"),
    ): Invoice {
        val invoice = Invoice(parent = parent, referenceMonth = month, grossAmount = total, netAmount = total, status = InvoiceStatus.SENT)
        invoice.lineItems += InvoiceLineItem(
            invoice = invoice, enrollment = enrollment, description = "Mensalidade", amount = total, type = LineItemType.MONTHLY_FEE,
        )
        val saved = invoiceRepository.saveAndFlush(invoice)
        val used = parentCreditService.applyToInvoice(parent.id!!, saved, total)
        saved.creditApplied = used
        saved.netAmount = total.subtract(used)
        return invoiceRepository.saveAndFlush(saved)
    }
}
