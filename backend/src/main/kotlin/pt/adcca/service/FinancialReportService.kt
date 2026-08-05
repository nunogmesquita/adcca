package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.CategoryBreakdownResponse
import pt.adcca.controller.dto.MonthlyProfitLossResponse
import pt.adcca.controller.dto.UnifiedFinancialMetrics
import pt.adcca.controller.dto.YearOverYearMonthResponse
import pt.adcca.controller.dto.YearOverYearResponse
import pt.adcca.model.enums.FinancialCategoryType
import pt.adcca.model.enums.FinancialPeriod
import pt.adcca.repository.FinancialEntryRepository
import pt.adcca.repository.InvoiceRepository
import java.math.BigDecimal
import java.time.LocalDate
import java.time.YearMonth
import java.time.format.DateTimeFormatter

@Service
class FinancialReportService(
    private val invoiceRepository: InvoiceRepository,
    private val entryRepository: FinancialEntryRepository,
) {

    @Transactional(readOnly = true)
    fun getUnifiedMetrics(
        period: FinancialPeriod?,
        from: LocalDate?,
        to: LocalDate?,
    ): UnifiedFinancialMetrics {
        val (dateFrom, dateTo) = resolveDateRange(period, from, to)
        val monthFrom = YearMonth.from(dateFrom).format(MONTH_FORMAT)
        val monthTo = YearMonth.from(dateTo).format(MONTH_FORMAT)

        val totalInvoiceRevenue = invoiceRepository.getTotalRevenueBetween(monthFrom, monthTo)
        val totalCustomRevenue = entryRepository.sumAmountByTypeAndDateBetween(
            FinancialCategoryType.REVENUE,
            dateFrom,
            dateTo,
        )
        val totalCustomCosts = entryRepository.sumAmountByTypeAndDateBetween(
            FinancialCategoryType.COST,
            dateFrom,
            dateTo,
        )
        val netProfitLoss = totalInvoiceRevenue.add(totalCustomRevenue).subtract(totalCustomCosts)

        return UnifiedFinancialMetrics(
            totalInvoiceRevenue = totalInvoiceRevenue,
            totalCustomRevenue = totalCustomRevenue,
            totalCustomCosts = totalCustomCosts,
            netProfitLoss = netProfitLoss,
            profitLossPerMonth = getProfitLossPerMonth(dateFrom, dateTo, monthFrom, monthTo),
            revenueByCategoryBreakdown = getRevenueByCategoryBreakdown(dateFrom, dateTo, monthFrom, monthTo),
            costByCategoryBreakdown = getCostByCategoryBreakdown(dateFrom, dateTo),
            yearOverYear = getYearOverYear(dateFrom, dateTo),
        )
    }

    @Suppress("MagicNumber")
    fun resolveDateRange(
        period: FinancialPeriod?,
        from: LocalDate?,
        to: LocalDate?,
    ): Pair<LocalDate, LocalDate> {
        val effectivePeriod = period ?: FinancialPeriod.THIS_YEAR
        val today = LocalDate.now()

        return when (effectivePeriod) {
            FinancialPeriod.THIS_MONTH -> {
                val ym = YearMonth.from(today)
                ym.atDay(1) to ym.atEndOfMonth()
            }
            FinancialPeriod.THIS_QUARTER -> {
                val quarterStart = today.withMonth(((today.monthValue - 1) / 3) * 3 + 1).withDayOfMonth(1)
                val quarterEnd = quarterStart.plusMonths(2).let { YearMonth.from(it).atEndOfMonth() }
                quarterStart to quarterEnd
            }
            FinancialPeriod.THIS_YEAR -> {
                LocalDate.of(today.year, 1, 1) to LocalDate.of(today.year, DECEMBER, LAST_DAY_DEC)
            }
            FinancialPeriod.LAST_YEAR -> {
                val lastYear = today.year - 1
                LocalDate.of(lastYear, 1, 1) to LocalDate.of(lastYear, DECEMBER, LAST_DAY_DEC)
            }
            FinancialPeriod.CUSTOM -> {
                val dateFrom = from ?: LocalDate.of(today.year, 1, 1)
                val dateTo = to ?: today
                dateFrom to dateTo
            }
        }
    }

    private fun getProfitLossPerMonth(
        dateFrom: LocalDate,
        dateTo: LocalDate,
        monthFrom: String,
        monthTo: String,
    ): List<MonthlyProfitLossResponse> {
        // Invoice revenue per month
        val invoiceRevenueMap = invoiceRepository.getRevenuePerMonthBetween(monthFrom, monthTo)
            .associate { it[0] as String to it[1] as BigDecimal }

        // Custom entries per month and type
        val entriesPerMonth = entryRepository.sumAmountPerMonthAndType(dateFrom, dateTo)
        val revenueMap = mutableMapOf<String, BigDecimal>()
        val costMap = mutableMapOf<String, BigDecimal>()

        for (row in entriesPerMonth) {
            val month = row[0] as String
            val type = row[1].toString()
            val amount = row[2] as BigDecimal
            if (type == "REVENUE") {
                revenueMap[month] = (revenueMap[month] ?: BigDecimal.ZERO).add(amount)
            } else {
                costMap[month] = (costMap[month] ?: BigDecimal.ZERO).add(amount)
            }
        }

        // Merge all months
        val allMonths = (invoiceRevenueMap.keys + revenueMap.keys + costMap.keys)
            .filter { it in monthFrom..monthTo }
            .distinct()
            .sorted()

        return allMonths.map { month ->
            val invoiceRev = invoiceRevenueMap[month] ?: BigDecimal.ZERO
            val customRev = revenueMap[month] ?: BigDecimal.ZERO
            val costs = costMap[month] ?: BigDecimal.ZERO
            MonthlyProfitLossResponse(
                month = month,
                revenue = invoiceRev.add(customRev),
                costs = costs,
                netProfitLoss = invoiceRev.add(customRev).subtract(costs),
            )
        }
    }

    private fun getRevenueByCategoryBreakdown(
        dateFrom: LocalDate,
        dateTo: LocalDate,
        monthFrom: String,
        monthTo: String,
    ): List<CategoryBreakdownResponse> {
        val result = mutableListOf<CategoryBreakdownResponse>()

        // Invoice revenue as "Desporto" category
        val invoiceRevenue = invoiceRepository.getTotalRevenueBetween(monthFrom, monthTo)
        if (invoiceRevenue > BigDecimal.ZERO) {
            result.add(CategoryBreakdownResponse(category = "Desporto", amount = invoiceRevenue))
        }

        // Custom revenue entries by category
        val customBreakdown = entryRepository.sumAmountByCategoryAndDateBetween(
            FinancialCategoryType.REVENUE,
            dateFrom,
            dateTo,
        )
        for (row in customBreakdown) {
            result.add(CategoryBreakdownResponse(category = row[0] as String, amount = row[1] as BigDecimal))
        }

        return result
    }

    private fun getCostByCategoryBreakdown(dateFrom: LocalDate, dateTo: LocalDate): List<CategoryBreakdownResponse> {
        return entryRepository.sumAmountByCategoryAndDateBetween(FinancialCategoryType.COST, dateFrom, dateTo)
            .map { row -> CategoryBreakdownResponse(category = row[0] as String, amount = row[1] as BigDecimal) }
    }

    private fun getYearOverYear(
        dateFrom: LocalDate,
        @Suppress(
            "UnusedParameter",
        ) dateTo: LocalDate,
    ): YearOverYearResponse {
        val currentYear = dateFrom.year
        val previousYear = currentYear - 1

        val currentYearData = getMonthlyTotalsForYear(currentYear)
        val previousYearData = getMonthlyTotalsForYear(previousYear)

        return YearOverYearResponse(
            currentYear = currentYear,
            previousYear = previousYear,
            currentYearData = currentYearData,
            previousYearData = previousYearData,
        )
    }

    private fun getMonthlyTotalsForYear(year: Int): List<YearOverYearMonthResponse> {
        val yearStart = LocalDate.of(year, 1, 1)
        val yearEnd = LocalDate.of(year, DECEMBER, LAST_DAY_DEC)
        val monthFrom = YearMonth.of(year, 1).format(MONTH_FORMAT)
        val monthTo = YearMonth.of(year, DECEMBER).format(MONTH_FORMAT)

        val invoiceRevenueMap = invoiceRepository.getRevenuePerMonthBetween(monthFrom, monthTo)
            .associate { it[0] as String to it[1] as BigDecimal }

        val entriesPerMonth = entryRepository.sumAmountPerMonthAndType(yearStart, yearEnd)
        val revenueMap = mutableMapOf<String, BigDecimal>()
        val costMap = mutableMapOf<String, BigDecimal>()

        for (row in entriesPerMonth) {
            val month = row[0] as String
            val type = row[1].toString()
            val amount = row[2] as BigDecimal
            if (type == "REVENUE") {
                revenueMap[month] = (revenueMap[month] ?: BigDecimal.ZERO).add(amount)
            } else {
                costMap[month] = (costMap[month] ?: BigDecimal.ZERO).add(amount)
            }
        }

        return (1..DECEMBER).map { monthNum ->
            val month = YearMonth.of(year, monthNum).format(MONTH_FORMAT)
            val invoiceRev = invoiceRevenueMap[month] ?: BigDecimal.ZERO
            val customRev = revenueMap[month] ?: BigDecimal.ZERO
            val costs = costMap[month] ?: BigDecimal.ZERO
            YearOverYearMonthResponse(
                month = month,
                revenue = invoiceRev.add(customRev),
                costs = costs,
            )
        }
    }

    companion object {
        private val MONTH_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM")
        private const val DECEMBER = 12
        private const val LAST_DAY_DEC = 31
    }
}
