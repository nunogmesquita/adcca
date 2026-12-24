package pt.adcca.service

import java.math.BigDecimal
import java.time.Clock
import java.time.LocalDate
import java.time.YearMonth
import java.time.format.DateTimeFormatter
import org.springframework.data.jpa.domain.Specification
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.CategoryBreakdownResponse
import pt.adcca.controller.dto.DebtorResponse
import pt.adcca.controller.dto.FinancialExportRow
import pt.adcca.controller.dto.FinancialReportData
import pt.adcca.controller.dto.MonthlyProfitLossResponse
import pt.adcca.controller.dto.SportRevenueResponse
import pt.adcca.controller.dto.UnifiedFinancialMetrics
import pt.adcca.controller.dto.YearOverYearMonthResponse
import pt.adcca.controller.dto.YearOverYearResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.FinancialEntry
import pt.adcca.model.Invoice
import pt.adcca.model.LineItemType
import pt.adcca.model.enums.FinancialCategoryType
import pt.adcca.model.enums.FinancialPeriod
import pt.adcca.model.enums.FinancialSystemKey
import pt.adcca.repository.FinancialCategoryRepository
import pt.adcca.repository.FinancialEntryRepository
import pt.adcca.repository.InvoiceLineItemRepository
import pt.adcca.repository.InvoiceRepository

@Service
class FinancialReportService(
    private val invoiceRepository: InvoiceRepository,
    private val invoiceLineItemRepository: InvoiceLineItemRepository,
    private val entryRepository: FinancialEntryRepository,
    private val categoryRepository: FinancialCategoryRepository,
    private val shopSales: ShopSales,
    private val clock: Clock,
) {

    /**
     * Builds the full data set for the rich financial report (PDF / Print). Reuses
     * [resolveDateRange] so the period heading and totals match the dashboard, pulls the itemized
     * rows from [getExportData], and adds a period-aware sport breakdown plus the current
     * top-debtors snapshot. Top debtors are an outstanding-balance snapshot (SENT + OVERDUE) and
     * are intentionally not period-filtered.
     */
    @Transactional(readOnly = true)
    fun getReportData(
        period: FinancialPeriod?,
        from: LocalDate?,
        to: LocalDate?,
        seasonName: String? = null,
    ): FinancialReportData {
        val metrics = getUnifiedMetrics(period, from, to, seasonName)
        val (dateFrom, dateTo) = resolveDateRange(period, from, to, seasonName)
        val monthFrom = YearMonth.from(dateFrom).format(MONTH_FORMAT)
        val monthTo = YearMonth.from(dateTo).format(MONTH_FORMAT)

        val revenueBySport = invoiceLineItemRepository.getRevenuePerSportBetween(monthFrom, monthTo)
            .map { row -> SportRevenueResponse(sport = row[0] as String, revenue = row[1] as BigDecimal) }

        val topDebtors = invoiceRepository.getDebtPerParent()
            .take(TOP_DEBTORS_LIMIT)
            .map { row ->
                DebtorResponse(
                    parentId = row[0].toString(),
                    parentName = row[1] as String,
                    amountOwed = row[2] as BigDecimal,
                )
            }

        return FinancialReportData(
            periodLabel = periodLabel(period ?: FinancialPeriod.THIS_YEAR, seasonName, dateFrom, dateTo),
            fromDate = dateFrom.format(DATE_FORMAT),
            toDate = dateTo.format(DATE_FORMAT),
            generatedAt = LocalDate.now(clock).format(DATE_FORMAT),
            totalInvoiceRevenue = metrics.totalInvoiceRevenue,
            totalShopRevenue = metrics.totalShopRevenue,
            totalCustomRevenue = metrics.totalCustomRevenue,
            totalCustomCosts = metrics.totalCustomCosts,
            netProfitLoss = metrics.netProfitLoss,
            revenueByCategory = metrics.revenueByCategoryBreakdown,
            costByCategory = metrics.costByCategoryBreakdown,
            revenueBySport = revenueBySport,
            topDebtors = topDebtors,
            rows = getExportData(period, from, to, null, seasonName),
        )
    }

    private fun periodLabel(
        period: FinancialPeriod,
        seasonName: String?,
        dateFrom: LocalDate,
        dateTo: LocalDate,
    ): String = when (period) {
        FinancialPeriod.THIS_MONTH -> "Este mês"
        FinancialPeriod.THIS_QUARTER -> "Este trimestre"
        FinancialPeriod.THIS_YEAR -> "Ano ${dateFrom.year}"
        FinancialPeriod.LAST_YEAR -> "Ano ${dateFrom.year}"
        FinancialPeriod.BY_SEASON -> "Época ${seasonName.orEmpty()}"
        FinancialPeriod.CUSTOM -> "${dateFrom.format(DATE_FORMAT)} a ${dateTo.format(DATE_FORMAT)}"
    }

    @Transactional(readOnly = true)
    fun getUnifiedMetrics(
        period: FinancialPeriod?,
        from: LocalDate?,
        to: LocalDate?,
        seasonName: String? = null,
    ): UnifiedFinancialMetrics {
        val (dateFrom, dateTo) = resolveDateRange(period, from, to, seasonName)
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
        val totalShopRevenue = shopSales.between(dateFrom, dateTo).sumOf { it.amount }
        val netProfitLoss = totalInvoiceRevenue.add(totalShopRevenue).add(totalCustomRevenue)
            .subtract(totalCustomCosts)

        return UnifiedFinancialMetrics(
            totalInvoiceRevenue = totalInvoiceRevenue,
            totalShopRevenue = totalShopRevenue,
            totalCustomRevenue = totalCustomRevenue,
            totalCustomCosts = totalCustomCosts,
            netProfitLoss = netProfitLoss,
            profitLossPerMonth = getProfitLossPerMonth(dateFrom, dateTo, monthFrom, monthTo),
            revenueByCategoryBreakdown = getRevenueByCategoryBreakdown(dateFrom, dateTo, monthFrom, monthTo),
            costByCategoryBreakdown = getCostByCategoryBreakdown(dateFrom, dateTo),
            yearOverYear = getYearOverYear(dateFrom),
        )
    }

    @Suppress("MagicNumber")
    fun resolveDateRange(
        period: FinancialPeriod?,
        from: LocalDate?,
        to: LocalDate?,
        seasonName: String? = null,
    ): Pair<LocalDate, LocalDate> {
        val effectivePeriod = period ?: FinancialPeriod.THIS_YEAR
        val today = LocalDate.now(clock)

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
            FinancialPeriod.BY_SEASON -> {
                val name = seasonName
                    ?: throw BadRequestException(Messages.SEASON_NAME_REQUIRED_FOR_PERIOD)
                SeasonDateWindow.resolve(name)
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
        val (revenueMap, costMap) = partitionEntriesByType(
            entryRepository.sumAmountPerMonthAndType(dateFrom, dateTo),
        )

        val shopMap = shopRevenuePerMonth(dateFrom, dateTo)

        // Merge all months
        val allMonths = (invoiceRevenueMap.keys + shopMap.keys + revenueMap.keys + costMap.keys)
            .filter { it in monthFrom..monthTo }
            .distinct()
            .sorted()

        return allMonths.map { month ->
            val invoiceRev = invoiceRevenueMap[month] ?: BigDecimal.ZERO
            val otherRev = (revenueMap[month] ?: BigDecimal.ZERO).add(shopMap[month] ?: BigDecimal.ZERO)
            val costs = costMap[month] ?: BigDecimal.ZERO
            MonthlyProfitLossResponse(
                month = month,
                revenue = invoiceRev.add(otherRev),
                costs = costs,
                netProfitLoss = invoiceRev.add(otherRev).subtract(costs),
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

        // Paid invoice lines by type, under the name of their system category (so renames show)
        val names = invoiceCategoryNames()
        val byType = invoiceLineItemRepository.sumPaidAmountByTypeBetween(monthFrom, monthTo)
            .associate { it[0] as LineItemType to it[1] as BigDecimal }
        for (key in FinancialSystemKey.entries) {
            val amount = key.lineItem?.let { byType[it] }
            if (amount != null && amount.signum() != 0) {
                result.add(CategoryBreakdownResponse(category = names.getValue(key), amount = amount))
            }
        }
        val credits = (byType[LineItemType.CREDIT] ?: BigDecimal.ZERO)
            .subtract(invoiceRepository.getTotalCreditAppliedBetween(monthFrom, monthTo))
        if (credits.signum() != 0) {
            result.add(CategoryBreakdownResponse(category = CREDITS_APPLIED_LABEL, amount = credits))
        }

        val shop = shopSales.between(dateFrom, dateTo).sumOf { it.amount }
        if (shop.signum() != 0) result.add(CategoryBreakdownResponse(category = SHOP_LABEL, amount = shop))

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

        val (revenueMap, costMap) = partitionEntriesByType(
            entryRepository.sumAmountPerMonthAndType(yearStart, yearEnd),
        )

        val shopMap = shopRevenuePerMonth(yearStart, yearEnd)

        return (1..DECEMBER).map { monthNum ->
            val month = YearMonth.of(year, monthNum).format(MONTH_FORMAT)
            val invoiceRev = invoiceRevenueMap[month] ?: BigDecimal.ZERO
            val otherRev = (revenueMap[month] ?: BigDecimal.ZERO).add(shopMap[month] ?: BigDecimal.ZERO)
            val costs = costMap[month] ?: BigDecimal.ZERO
            YearOverYearMonthResponse(
                month = month,
                revenue = invoiceRev.add(otherRev),
                costs = costs,
            )
        }
    }

    @Transactional(readOnly = true)
    fun getExportData(
        period: FinancialPeriod?,
        from: LocalDate?,
        to: LocalDate?,
        type: FinancialCategoryType?,
        seasonName: String? = null,
    ): List<FinancialExportRow> {
        val (dateFrom, dateTo) = resolveDateRange(period, from, to, seasonName)
        val monthFrom = YearMonth.from(dateFrom).format(MONTH_FORMAT)
        val monthTo = YearMonth.from(dateTo).format(MONTH_FORMAT)

        val rows = mutableListOf<FinancialExportRow>()

        // Invoice revenue (only if type is null or REVENUE)
        if (type == null || type == FinancialCategoryType.REVENUE) {
            val paidInvoices = invoiceRepository.findByStatusAndReferenceMonthRange(monthFrom, monthTo)
            val names = invoiceCategoryNames()
            for (invoice in paidInvoices) {
                rows.addAll(invoiceRows(invoice, names))
            }
            rows.addAll(shopSales.between(dateFrom, dateTo).map(::shopRow))
        }

        // Custom entries
        val entries = entryRepository.findAll(
            buildExportSpec(type, dateFrom, dateTo),
        )
        for (entry in entries) {
            rows.add(
                FinancialExportRow(
                    date = entry.date.toString(),
                    source = SOURCE_MANUAL,
                    category = entry.category.name,
                    description = entry.description,
                    type = entry.category.type.name,
                    amount = entry.amount,
                ),
            )
        }

        return rows.sortedBy { it.date }
    }

    /**
     * One row per line item type of the paid [invoice], plus a negative "Créditos aplicados" row
     * when credit was used, so the rows add up to the invoice's net amount.
     */
    private fun invoiceRows(invoice: Invoice, names: Map<FinancialSystemKey, String>): List<FinancialExportRow> {
        fun row(category: String, amount: BigDecimal) = FinancialExportRow(
            date = invoice.referenceMonth,
            source = SOURCE_INVOICE,
            category = category,
            description = "Fatura ${invoice.parent.name}",
            type = "REVENUE",
            amount = amount,
        )

        val byType = invoice.lineItems.groupBy { it.type }
            .mapValues { (_, items) -> items.sumOf { it.amount.subtract(it.discount) } }
        val rows = FinancialSystemKey.entries.mapNotNull { key ->
            val amount = key.lineItem?.let { byType[it] }
            if (amount == null || amount.signum() == 0) null else row(names.getValue(key), amount)
        }
        val credits = (byType[LineItemType.CREDIT] ?: BigDecimal.ZERO).subtract(invoice.creditApplied)
        return if (credits.signum() == 0) rows else rows + row(CREDITS_APPLIED_LABEL, credits)
    }

    private fun shopRow(movement: ShopMovement) = FinancialExportRow(
        date = movement.date.toString(),
        source = SHOP_LABEL,
        category = SHOP_LABEL,
        description = if (movement.amount.signum() < 0) {
            "Devolução da encomenda ${movement.orderNumber}"
        } else {
            "Encomenda ${movement.orderNumber}"
        },
        type = "REVENUE",
        amount = movement.amount,
    )

    private fun shopRevenuePerMonth(from: LocalDate, to: LocalDate): Map<String, BigDecimal> =
        shopSales.between(from, to)
            .groupBy { it.date.format(MONTH_FORMAT) }
            .mapValues { (_, movements) -> movements.sumOf { it.amount } }

    private fun invoiceCategoryNames(): Map<FinancialSystemKey, String> {
        val stored = categoryRepository.findAll().mapNotNull { c -> c.systemKey?.let { it to c.name } }.toMap()
        return FinancialSystemKey.entries.associateWith { stored[it] ?: it.name }
    }

    @Suppress("SpreadOperator")
    private fun buildExportSpec(
        type: FinancialCategoryType?,
        dateFrom: LocalDate,
        dateTo: LocalDate,
    ): Specification<FinancialEntry> {
        return Specification { root, _, cb ->
            val predicates = mutableListOf<jakarta.persistence.criteria.Predicate>()
            predicates.add(cb.greaterThanOrEqualTo(root.get("date"), dateFrom))
            predicates.add(cb.lessThanOrEqualTo(root.get("date"), dateTo))
            type?.let {
                predicates.add(cb.equal(root.get<Any>("category").get<String>("type"), it))
            }
            cb.and(*predicates.toTypedArray())
        }
    }

    private fun partitionEntriesByType(
        rows: List<Array<Any>>,
    ): Pair<Map<String, BigDecimal>, Map<String, BigDecimal>> {
        val revenueMap = mutableMapOf<String, BigDecimal>()
        val costMap = mutableMapOf<String, BigDecimal>()

        for (row in rows) {
            val month = row[0] as String
            val type = row[1].toString()
            val amount = row[2] as BigDecimal
            if (type == "REVENUE") {
                revenueMap[month] = (revenueMap[month] ?: BigDecimal.ZERO).add(amount)
            } else {
                costMap[month] = (costMap[month] ?: BigDecimal.ZERO).add(amount)
            }
        }

        return revenueMap to costMap
    }

    companion object {
        private val MONTH_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM")
        private val DATE_FORMAT = DateTimeFormatter.ofPattern("dd/MM/yyyy")
        private const val DECEMBER = 12
        private const val LAST_DAY_DEC = 31
        private const val SOURCE_INVOICE = "Fatura"
        private const val SHOP_LABEL = "Loja"
        private const val SOURCE_MANUAL = "Entrada manual"
        private const val CREDITS_APPLIED_LABEL = "Créditos aplicados"
        private const val TOP_DEBTORS_LIMIT = 10
    }
}
