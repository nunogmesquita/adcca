package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.eq
import org.mockito.kotlin.whenever
import pt.adcca.model.enums.FinancialCategoryType
import pt.adcca.model.enums.FinancialPeriod
import pt.adcca.repository.FinancialEntryRepository
import pt.adcca.repository.InvoiceRepository
import java.math.BigDecimal
import java.time.LocalDate
import java.time.YearMonth

@ExtendWith(MockitoExtension::class)
class FinancialReportServiceTest {

    @InjectMocks
    private lateinit var service: FinancialReportService

    @Mock
    private lateinit var invoiceRepository: InvoiceRepository

    @Mock
    private lateinit var entryRepository: FinancialEntryRepository

    // --- Period resolution tests ---

    @Test
    fun `resolveDateRange THIS_MONTH returns current month boundaries`() {
        val today = LocalDate.now()
        val expected = YearMonth.from(today).atDay(1) to YearMonth.from(today).atEndOfMonth()

        val result = service.resolveDateRange(FinancialPeriod.THIS_MONTH, null, null)

        assertEquals(expected, result)
    }

    @Test
    fun `resolveDateRange THIS_YEAR returns year boundaries`() {
        val today = LocalDate.now()
        val expected = LocalDate.of(today.year, 1, 1) to LocalDate.of(today.year, 12, 31)

        val result = service.resolveDateRange(FinancialPeriod.THIS_YEAR, null, null)

        assertEquals(expected, result)
    }

    @Test
    fun `resolveDateRange LAST_YEAR returns previous year boundaries`() {
        val today = LocalDate.now()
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
        val today = LocalDate.now()
        val expected = LocalDate.of(today.year, 1, 1) to LocalDate.of(today.year, 12, 31)

        val result = service.resolveDateRange(null, null, null)

        assertEquals(expected, result)
    }

    @Test
    fun `resolveDateRange BY_SEASON returns the season window 1 Sept to 31 Aug`() {
        val expected = LocalDate.of(2025, 9, 1) to LocalDate.of(2026, 8, 31)

        val result = service.resolveDateRange(FinancialPeriod.BY_SEASON, null, null, "2025/2026")

        assertEquals(expected, result)
    }

    @Test
    fun `resolveDateRange BY_SEASON attributes a July entry to the previous-named season`() {
        // A date of 2026-07-15 falls within the 2025/2026 window (Sep 2025 - Aug 2026),
        // NOT the 2026/2027 window, even though 2026/2027 may already be the active season.
        val (from, to) = service.resolveDateRange(FinancialPeriod.BY_SEASON, null, null, "2025/2026")
        val july2026 = LocalDate.of(2026, 7, 15)
        val august2026 = LocalDate.of(2026, 8, 31)

        assert(!july2026.isBefore(from) && !july2026.isAfter(to))
        assert(!august2026.isBefore(from) && !august2026.isAfter(to))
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
    fun `getUnifiedMetrics includes Desporto in revenue breakdown when invoice revenue exists`() {
        whenever(invoiceRepository.getTotalRevenueBetween(any(), any()))
            .thenReturn(BigDecimal("500.00"))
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

        val result = service.getUnifiedMetrics(FinancialPeriod.THIS_YEAR, null, null)

        assertEquals(2, result.revenueByCategoryBreakdown.size)
        assertEquals("Desporto", result.revenueByCategoryBreakdown[0].category)
        assertEquals(BigDecimal("500.00"), result.revenueByCategoryBreakdown[0].amount)
        assertEquals("Aluguer", result.revenueByCategoryBreakdown[1].category)
        assertEquals(BigDecimal("200.00"), result.revenueByCategoryBreakdown[1].amount)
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
        assertEquals(LocalDate.now().year, result.yearOverYear.currentYear)
        assertEquals(LocalDate.now().year - 1, result.yearOverYear.previousYear)
    }
}
