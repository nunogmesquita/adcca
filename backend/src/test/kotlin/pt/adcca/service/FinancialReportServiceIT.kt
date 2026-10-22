package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.model.enums.FinancialCategoryType
import pt.adcca.model.enums.FinancialPeriod
import pt.adcca.model.enums.ParentRelation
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
