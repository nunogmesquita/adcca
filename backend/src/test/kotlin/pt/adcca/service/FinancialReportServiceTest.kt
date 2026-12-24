package pt.adcca.service

import java.math.BigDecimal
import java.time.Clock
import java.time.LocalDate
import java.time.YearMonth
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.Mockito.lenient
import org.mockito.Spy
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.eq
import org.mockito.kotlin.whenever
import pt.adcca.TestClock
import pt.adcca.model.FinancialCategory
import pt.adcca.model.FinancialEntry
import pt.adcca.model.LineItemType
import pt.adcca.model.enums.FinancialCategoryType
import pt.adcca.model.enums.FinancialPeriod
import pt.adcca.model.enums.FinancialSystemKey
import pt.adcca.repository.FinancialCategoryRepository
import pt.adcca.repository.FinancialEntryRepository
import pt.adcca.repository.InvoiceLineItemRepository
import pt.adcca.repository.InvoiceRepository

@ExtendWith(MockitoExtension::class)
class FinancialReportServiceTest {

    @Spy
    private var clock: Clock = TestClock()

    @InjectMocks
    private lateinit var service: FinancialReportService

    @Mock
    private lateinit var invoiceRepository: InvoiceRepository

    @Mock
    private lateinit var invoiceLineItemRepository: InvoiceLineItemRepository

    @Mock
    private lateinit var entryRepository: FinancialEntryRepository

    @Mock
    private lateinit var categoryRepository: FinancialCategoryRepository

    @Mock
    private lateinit var shopSales: ShopSales

    @BeforeEach
    fun noCreditsByDefault() {
        lenient().`when`(invoiceRepository.getTotalCreditAppliedBetween(any(), any())).thenReturn(BigDecimal.ZERO)
    }

    // --- Period resolution tests ---

    @Test
    fun `resolveDateRange THIS_MONTH returns current month boundaries`() {
        val today = TestClock.TODAY
        val expected = YearMonth.from(today).atDay(1) to YearMonth.from(today).atEndOfMonth()

        val result = service.resolveDateRange(FinancialPeriod.THIS_MONTH, null, null)

        assertEquals(expected, result)
    }

    @Test
    fun `resolveDateRange THIS_YEAR returns year boundaries`() {
        val today = TestClock.TODAY
        val expected = LocalDate.of(today.year, 1, 1) to LocalDate.of(today.year, 12, 31)

        val result = service.resolveDateRange(FinancialPeriod.THIS_YEAR, null, null)

        assertEquals(expected, result)
    }

    @Test
    fun `resolveDateRange LAST_YEAR returns previous year boundaries`() {
        val today = TestClock.TODAY
        val lastYear = today.year - 1
        val expected = LocalDate.of(lastYear, 1, 1) to LocalDate.of(lastYear, 12, 31)

        val result = service.resolveDateRange(FinancialPeriod.LAST_YEAR, null, null)

        assertEquals(expected, result)
    }

    @Test
    fun `resolveDateRange CUSTOM uses provided dates`() {
        val from = LocalDate.of(2024, 3, 1)
        val to = LocalDate.of(2024, 6, 30)
        val expected = from to to

        val result = service.resolveDateRange(FinancialPeriod.CUSTOM, from, to)

        assertEquals(expected, result)
    }

    @Test
    fun `resolveDateRange null defaults to THIS_YEAR`() {
        val today = TestClock.TODAY
        val expected = LocalDate.of(today.year, 1, 1) to LocalDate.of(today.year, 12, 31)

        val result = service.resolveDateRange(null, null, null)

        assertEquals(expected, result)
    }

    @Test
    fun `resolveDateRange BY_SEASON returns the season window 1 Aug to 31 Jul`() {
        val expected = LocalDate.of(2025, 8, 1) to LocalDate.of(2026, 7, 31)

        val result = service.resolveDateRange(FinancialPeriod.BY_SEASON, null, null, "2025/2026")

        assertEquals(expected, result)
    }

    @Test
    fun `resolveDateRange BY_SEASON keeps July in the season and leaves August to the next`() {
        // The season turns over on 1 August: 2026-07-31 is 2025/2026, 2026-08-01 is 2026/2027.
        val (from, to) = service.resolveDateRange(FinancialPeriod.BY_SEASON, null, null, "2025/2026")
        val (nextFrom, _) = service.resolveDateRange(FinancialPeriod.BY_SEASON, null, null, "2026/2027")

        assertEquals(LocalDate.of(2026, 7, 31), to)
        assertEquals(LocalDate.of(2026, 8, 1), nextFrom)
        assert(!LocalDate.of(2026, 7, 15).isBefore(from))
    }

    @Test
    fun `resolveDateRange BY_SEASON without a season name throws`() {
        org.junit.jupiter.api.Assertions.assertThrows(
            pt.adcca.error.BadRequestException::class.java,
        ) {
            service.resolveDateRange(FinancialPeriod.BY_SEASON, null, null, null)
        }
    }

    @Test
    fun `resolveDateRange THIS_QUARTER resolves correctly`() {
        val result = service.resolveDateRange(FinancialPeriod.THIS_QUARTER, null, null)

        val (from, to) = result
        // Quarter should be 3 months
        val monthsBetween = java.time.Period.between(from, to.plusDays(1)).months
        assertEquals(true, monthsBetween in 2..3)
        assertEquals(1, from.dayOfMonth)
    }

    // --- Unified metrics tests ---

    @Test
    fun `getUnifiedMetrics calculates net profit loss correctly`() {
        whenever(invoiceRepository.getTotalRevenueBetween(any(), any()))
            .thenReturn(BigDecimal("1000.00"))
        whenever(entryRepository.sumAmountByTypeAndDateBetween(eq(FinancialCategoryType.REVENUE), any(), any()))
            .thenReturn(BigDecimal("300.00"))
        whenever(entryRepository.sumAmountByTypeAndDateBetween(eq(FinancialCategoryType.COST), any(), any()))
            .thenReturn(BigDecimal("500.00"))
        whenever(invoiceRepository.getRevenuePerMonthBetween(any(), any()))
            .thenReturn(emptyList())
        whenever(entryRepository.sumAmountPerMonthAndType(any(), any()))
            .thenReturn(emptyList())
        whenever(entryRepository.sumAmountByCategoryAndDateBetween(any(), any(), any()))
            .thenReturn(emptyList())

        val result = service.getUnifiedMetrics(FinancialPeriod.THIS_YEAR, null, null)

        assertEquals(BigDecimal("1000.00"), result.totalInvoiceRevenue)
        assertEquals(BigDecimal("300.00"), result.totalCustomRevenue)
        assertEquals(BigDecimal("500.00"), result.totalCustomCosts)
        assertEquals(BigDecimal("800.00"), result.netProfitLoss) // 1000 + 300 - 500
    }

    @Test
    fun `the Loja has its own line and counts in every total`() {
        val day = LocalDate.of(TestClock.TODAY.year, 3, 10)
        whenever(shopSales.between(any(), any())).thenReturn(
            listOf(
                ShopMovement(day, "L-0001", BigDecimal("30.00")),
                ShopMovement(day.plusDays(1), "L-0001", BigDecimal("-10.00")),
            ),
        )
        whenever(invoiceRepository.getTotalRevenueBetween(any(), any())).thenReturn(BigDecimal("100.00"))
        whenever(entryRepository.sumAmountByTypeAndDateBetween(any(), any(), any())).thenReturn(BigDecimal.ZERO)

        val result = service.getUnifiedMetrics(FinancialPeriod.THIS_YEAR, null, null)

        assertEquals(BigDecimal("20.00"), result.totalShopRevenue)
        assertEquals(BigDecimal("120.00"), result.netProfitLoss)
        assertEquals(listOf("Loja" to BigDecimal("20.00")), result.revenueByCategoryBreakdown.map { it.category to it.amount })
        assertEquals(BigDecimal("20.00"), result.profitLossPerMonth.single().revenue)
        assertEquals(BigDecimal("20.00"), result.yearOverYear.currentYearData[2].revenue)
        assertEquals(
            listOf("Encomenda L-0001", "Devolução da encomenda L-0001"),
            service.getExportData(FinancialPeriod.THIS_YEAR, null, null, FinancialCategoryType.REVENUE)
                .map { it.description },
        )
    }

    @Test
    fun `getUnifiedMetrics returns empty lists when no data`() {
        whenever(invoiceRepository.getTotalRevenueBetween(any(), any()))
            .thenReturn(BigDecimal.ZERO)
        whenever(entryRepository.sumAmountByTypeAndDateBetween(any(), any(), any()))
            .thenReturn(BigDecimal.ZERO)
        whenever(invoiceRepository.getRevenuePerMonthBetween(any(), any()))
            .thenReturn(emptyList())
        whenever(entryRepository.sumAmountPerMonthAndType(any(), any()))
            .thenReturn(emptyList())
        whenever(entryRepository.sumAmountByCategoryAndDateBetween(any(), any(), any()))
            .thenReturn(emptyList())

        val result = service.getUnifiedMetrics(FinancialPeriod.THIS_YEAR, null, null)

        assertEquals(BigDecimal.ZERO, result.netProfitLoss)
        assertEquals(emptyList<Any>(), result.profitLossPerMonth)
        assertEquals(emptyList<Any>(), result.revenueByCategoryBreakdown)
        assertEquals(emptyList<Any>(), result.costByCategoryBreakdown)
    }

    @Test
    fun `getUnifiedMetrics breaks invoice revenue down by line type under the category names`() {
        whenever(invoiceRepository.getTotalRevenueBetween(any(), any()))
            .thenReturn(BigDecimal("450.00"))
        whenever(entryRepository.sumAmountByTypeAndDateBetween(any(), any(), any()))
            .thenReturn(BigDecimal.ZERO)
        whenever(invoiceRepository.getRevenuePerMonthBetween(any(), any()))
            .thenReturn(emptyList())
        whenever(entryRepository.sumAmountPerMonthAndType(any(), any()))
            .thenReturn(emptyList())
        whenever(entryRepository.sumAmountByCategoryAndDateBetween(eq(FinancialCategoryType.REVENUE), any(), any()))
            .thenReturn(listOf(arrayOf("Aluguer" as Any, BigDecimal("200.00") as Any)))
        whenever(entryRepository.sumAmountByCategoryAndDateBetween(eq(FinancialCategoryType.COST), any(), any()))
            .thenReturn(emptyList())
        whenever(categoryRepository.findAll()).thenReturn(
            listOf(FinancialCategory("Quotas", FinancialCategoryType.REVENUE, FinancialSystemKey.MONTHLY_FEE)),
        )
        whenever(invoiceLineItemRepository.sumPaidAmountByTypeBetween(any(), any())).thenReturn(
            listOf(
                arrayOf(LineItemType.MONTHLY_FEE as Any, BigDecimal("400.00") as Any),
                arrayOf(LineItemType.INSURANCE as Any, BigDecimal("60.00") as Any),
            ),
        )
        whenever(invoiceRepository.getTotalCreditAppliedBetween(any(), any())).thenReturn(BigDecimal("10.00"))

        val result = service.getUnifiedMetrics(FinancialPeriod.THIS_YEAR, null, null)

        val breakdown = result.revenueByCategoryBreakdown.map { it.category to it.amount }
        assertEquals(
            listOf(
                "Quotas" to BigDecimal("400.00"),
                "INSURANCE" to BigDecimal("60.00"),
                "Créditos aplicados" to BigDecimal("-10.00"),
                "Aluguer" to BigDecimal("200.00"),
            ),
            breakdown,
        )
        // The invoice rows add up to the paid invoices' net amount.
        assertEquals(BigDecimal("450.00"), breakdown.take(3).fold(BigDecimal.ZERO) { acc, r -> acc.add(r.second) })
    }

    @Test
    fun `getUnifiedMetrics year over year includes 12 months for each year`() {
        whenever(invoiceRepository.getTotalRevenueBetween(any(), any()))
            .thenReturn(BigDecimal.ZERO)
        whenever(entryRepository.sumAmountByTypeAndDateBetween(any(), any(), any()))
            .thenReturn(BigDecimal.ZERO)
        whenever(invoiceRepository.getRevenuePerMonthBetween(any(), any()))
            .thenReturn(emptyList())
        whenever(entryRepository.sumAmountPerMonthAndType(any(), any()))
            .thenReturn(emptyList())
        whenever(entryRepository.sumAmountByCategoryAndDateBetween(any(), any(), any()))
            .thenReturn(emptyList())

        val result = service.getUnifiedMetrics(FinancialPeriod.THIS_YEAR, null, null)

        assertEquals(12, result.yearOverYear.currentYearData.size)
        assertEquals(12, result.yearOverYear.previousYearData.size)
        assertEquals(TestClock.TODAY.year, result.yearOverYear.currentYear)
        assertEquals(TestClock.TODAY.year - 1, result.yearOverYear.previousYear)
    }

    // --- Report data tests ---

    @Test
    fun `getReportData aggregates totals, sport breakdown, debtors and rows`() {
        whenever(invoiceRepository.getTotalRevenueBetween(any(), any()))
            .thenReturn(BigDecimal("1000.00"))
        whenever(entryRepository.sumAmountByTypeAndDateBetween(eq(FinancialCategoryType.REVENUE), any(), any()))
            .thenReturn(BigDecimal("200.00"))
        whenever(entryRepository.sumAmountByTypeAndDateBetween(eq(FinancialCategoryType.COST), any(), any()))
            .thenReturn(BigDecimal("300.00"))
        whenever(invoiceRepository.getRevenuePerMonthBetween(any(), any())).thenReturn(emptyList())
        whenever(entryRepository.sumAmountPerMonthAndType(any(), any())).thenReturn(emptyList())
        whenever(entryRepository.sumAmountByCategoryAndDateBetween(any(), any(), any())).thenReturn(emptyList())
        whenever(invoiceLineItemRepository.getRevenuePerSportBetween(any(), any()))
            .thenReturn(listOf(arrayOf("FUTSAL" as Any, BigDecimal("600.00") as Any)))
        whenever(invoiceRepository.getDebtPerParent())
            .thenReturn(listOf(arrayOf("p1" as Any, "Ana" as Any, BigDecimal("150.00") as Any)))
        whenever(invoiceRepository.findByStatusAndReferenceMonthRange(any(), any())).thenReturn(emptyList())
        whenever(entryRepository.findAll(any<org.springframework.data.jpa.domain.Specification<FinancialEntry>>()))
            .thenReturn(emptyList())

        val result = service.getReportData(FinancialPeriod.THIS_YEAR, null, null, null)

        assertEquals(BigDecimal("1000.00"), result.totalInvoiceRevenue)
        assertEquals(BigDecimal("200.00"), result.totalCustomRevenue)
        assertEquals(BigDecimal("300.00"), result.totalCustomCosts)
        assertEquals(BigDecimal("900.00"), result.netProfitLoss) // 1000 + 200 - 300
        assertEquals(1, result.revenueBySport.size)
        assertEquals("FUTSAL", result.revenueBySport[0].sport)
        assertEquals(1, result.topDebtors.size)
        assertEquals("Ana", result.topDebtors[0].parentName)
        assertEquals("Ano ${TestClock.TODAY.year}", result.periodLabel)
    }

    @Test
    fun `getReportData BY_SEASON uses the season label`() {
        whenever(invoiceRepository.getTotalRevenueBetween(any(), any())).thenReturn(BigDecimal.ZERO)
        whenever(entryRepository.sumAmountByTypeAndDateBetween(any(), any(), any())).thenReturn(BigDecimal.ZERO)
        whenever(invoiceRepository.getRevenuePerMonthBetween(any(), any())).thenReturn(emptyList())
        whenever(entryRepository.sumAmountPerMonthAndType(any(), any())).thenReturn(emptyList())
        whenever(entryRepository.sumAmountByCategoryAndDateBetween(any(), any(), any())).thenReturn(emptyList())
        whenever(invoiceLineItemRepository.getRevenuePerSportBetween(any(), any())).thenReturn(emptyList())
        whenever(invoiceRepository.getDebtPerParent()).thenReturn(emptyList())
        whenever(invoiceRepository.findByStatusAndReferenceMonthRange(any(), any())).thenReturn(emptyList())
        whenever(entryRepository.findAll(any<org.springframework.data.jpa.domain.Specification<FinancialEntry>>()))
            .thenReturn(emptyList())

        val result = service.getReportData(FinancialPeriod.BY_SEASON, null, null, "2025/2026")

        assertEquals("Época 2025/2026", result.periodLabel)
    }
}
