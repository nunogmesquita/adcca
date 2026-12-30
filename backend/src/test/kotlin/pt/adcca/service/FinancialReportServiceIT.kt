package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.model.enums.FinancialCategoryType
import pt.adcca.model.enums.FinancialPeriod
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.FinancialCategoryRepository
import pt.adcca.repository.InvoiceLineItemRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentRepository

class FinancialReportServiceIT : IntegrationTestBase() {

    @Autowired
    private lateinit var service: FinancialReportService

    @Autowired
    private lateinit var parentRepository: ParentRepository

    @Autowired
    private lateinit var invoiceRepository: InvoiceRepository

    @Autowired
    private lateinit var lineItemRepository: InvoiceLineItemRepository

    @Autowired
    private lateinit var categoryRepository: FinancialCategoryRepository

    @Autowired
    private lateinit var activityRepository: ActivityRepository

    @Autowired
    private lateinit var athleteRepository: AthleteRepository

    @Autowired
    private lateinit var submissionRepository: EnrollmentSubmissionRepository

    @Autowired
    private lateinit var enrollmentRepository: EnrollmentRepository

    private val month = "2031-03"
    private val from = LocalDate.of(2031, 3, 1)
    private val to = LocalDate.of(2031, 3, 31)

    private fun paidInvoice(email: String, credit: String, lines: Map<LineItemType, String>): Invoice {
        val parent = parentRepository.saveAndFlush(
            Parent(
                name = "Report Parent",
                email = email,
                phone = "912345678",
                relation = ParentRelation.MAE,
                whatsAppConsent = false,
            ),
        )
        val gross = lines.values.fold(BigDecimal.ZERO) { acc, v -> acc.add(BigDecimal(v)) }
        val invoice = invoiceRepository.saveAndFlush(
            Invoice(
                parent = parent,
                referenceMonth = month,
                grossAmount = gross,
                creditApplied = BigDecimal(credit),
                netAmount = gross.subtract(BigDecimal(credit)),
                status = InvoiceStatus.PAID,
            ),
        )
        lines.forEach { (type, amount) ->
            lineItemRepository.saveAndFlush(
                InvoiceLineItem(invoice = invoice, description = type.name, amount = BigDecimal(amount), type = type),
            )
        }
        return invoice
    }

    @Test
    fun `revenue breakdown and export add up to the paid invoices net amount`() {
        val suffix = System.nanoTime()
        paidInvoice(
            "report-a-$suffix@example.com",
            "5.00",
            mapOf(LineItemType.MONTHLY_FEE to "30.00", LineItemType.INSURANCE to "10.00"),
        )
        paidInvoice("report-b-$suffix@example.com", "0.00", mapOf(LineItemType.MONTHLY_FEE to "25.00"))
        val expected = invoiceRepository.getTotalRevenueBetween(month, month)

        val metrics = service.getUnifiedMetrics(FinancialPeriod.CUSTOM, from, to)
        val exported = service.getExportData(FinancialPeriod.CUSTOM, from, to, FinancialCategoryType.REVENUE)

        val breakdown = metrics.revenueByCategoryBreakdown.associate { it.category to it.amount }
        assertEquals(BigDecimal("55.00"), breakdown["Mensalidades"])
        assertEquals(BigDecimal("10.00"), breakdown["Seguro"])
        assertEquals(BigDecimal("-5.00"), breakdown["Créditos aplicados"])
        assertEquals(expected, breakdown.values.fold(BigDecimal.ZERO) { acc, v -> acc.add(v) })
        assertEquals(expected, exported.fold(BigDecimal.ZERO) { acc, r -> acc.add(r.amount) })
    }

    @Test
    fun `a fee counts for the sport it was charged for, after the athlete moves to another`() {
        val parent = parentRepository.saveAndFlush(
            Parent(name = "P", email = "report-d-${System.nanoTime()}@example.com", relation = ParentRelation.MAE),
        )
        val athlete = athleteRepository.saveAndFlush(
            Athlete(name = "A", birthDate = LocalDate.of(2020, 1, 1), gender = Gender.F, parent = parent),
        )
        val submission = submissionRepository.saveAndFlush(
            EnrollmentSubmission(athlete = athlete, parent = parent, season = "2030/2031"),
        )
        val enrollment = enrollmentRepository.saveAndFlush(
            Enrollment(submission = submission, athlete = athlete, activity = activity("Futsal")),
        )
        val invoice = invoiceRepository.saveAndFlush(
            Invoice(
                parent = parent,
                referenceMonth = month,
                grossAmount = BigDecimal("30.00"),
                netAmount = BigDecimal("30.00"),
                status = InvoiceStatus.PAID,
            ),
        )
        lineItemRepository.saveAndFlush(
            InvoiceLineItem(
                invoice = invoice,
                enrollment = enrollment,
                description = "Futsal",
                amount = BigDecimal("30.00"),
                type = LineItemType.MONTHLY_FEE,
            ),
        )

        enrollment.activity = activity("Voleibol")
        enrollmentRepository.saveAndFlush(enrollment)

        val report = service.getReportData(FinancialPeriod.CUSTOM, from, to)
        assertEquals(mapOf("Futsal" to BigDecimal("30.00")), report.revenueBySport.associate { it.sport to it.revenue })
        // The dashboard's all-time figures, from their own query.
        val everPaid = lineItemRepository.getRevenuePerSport().associate { it[0] to it[1] }
        assertEquals(mapOf<Any, Any>("Futsal" to BigDecimal("30.00")), everPaid)
    }

    private fun activity(sport: String): Activity = activityRepository.saveAndFlush(
        Activity(sport = sport, level = "L${System.nanoTime()}", season = "2030/2031", price = BigDecimal("30.00"), location = "Pav"),
    )

    @Test
    fun `a renamed system category shows its new name in the breakdown`() {
        paidInvoice("report-c-${System.nanoTime()}@example.com", "0.00", mapOf(LineItemType.EQUIPMENT to "40.00"))
        val equipment = categoryRepository.findAll().first { it.systemKey?.name == "EQUIPMENT" }
        val original = equipment.name
        equipment.name = "Material desportivo"
        categoryRepository.saveAndFlush(equipment)
        try {
            val metrics = service.getUnifiedMetrics(FinancialPeriod.CUSTOM, from, to)

            assertEquals(
                BigDecimal("40.00"),
                metrics.revenueByCategoryBreakdown.first { it.category == "Material desportivo" }.amount,
            )
        } finally {
            equipment.name = original
            categoryRepository.saveAndFlush(equipment)
        }
    }
}
