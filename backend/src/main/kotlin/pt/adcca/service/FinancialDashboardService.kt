package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.DebtorResponse
import pt.adcca.controller.dto.FinancialDashboardResponse
import pt.adcca.controller.dto.MonthlyRevenueResponse
import pt.adcca.controller.dto.PaymentRateResponse
import pt.adcca.controller.dto.SportRevenueResponse
import pt.adcca.model.InvoiceStatus
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.FeeSuspensionRepository
import pt.adcca.repository.InvoiceLineItemRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentCreditRepository
import java.math.BigDecimal
import java.time.LocalDate
import java.time.YearMonth
import java.time.format.DateTimeFormatter

@Service
class FinancialDashboardService(
    private val invoiceRepository: InvoiceRepository,
    private val invoiceLineItemRepository: InvoiceLineItemRepository,
    private val feeSuspensionRepository: FeeSuspensionRepository,
    private val parentCreditRepository: ParentCreditRepository,
    private val athleteRepository: AthleteRepository,
) {

    @Transactional(readOnly = true)
    fun getDashboard(): FinancialDashboardResponse {
        val currentMonth = YearMonth.now().format(DateTimeFormatter.ofPattern("yyyy-MM"))

        return FinancialDashboardResponse(
            revenueThisMonth = getRevenueForMonth(currentMonth),
            outstandingDebt = getOutstandingDebt(),
            paymentRate = getPaymentRate(),
            suspendedAthleteCount = getSuspendedAthleteCount(),
            creditBalanceOutstanding = getCreditBalanceOutstanding(),
            revenuePerMonth = getRevenuePerMonth(),
            revenuePerSport = getRevenuePerSport(),
            topDebtors = getTopDebtors(),
        )
    }

    private fun getRevenueForMonth(month: String): BigDecimal {
        return invoiceRepository.findByStatusAndReferenceMonth(InvoiceStatus.PAID, month)
            .sumOf { it.netAmount }
    }

    private fun getOutstandingDebt(): BigDecimal {
        val sent = invoiceRepository.findByStatus(InvoiceStatus.SENT).sumOf { it.netAmount }
        val overdue = invoiceRepository.findByStatus(InvoiceStatus.OVERDUE).sumOf { it.netAmount }
        return sent.add(overdue)
    }

    private fun getPaymentRate(): PaymentRateResponse {
        val paid = invoiceRepository.countByStatus(InvoiceStatus.PAID).toInt()
        val overdue = invoiceRepository.countByStatus(InvoiceStatus.OVERDUE).toInt()
        val sent = invoiceRepository.countByStatus(InvoiceStatus.SENT).toInt()
        val total = paid + overdue + sent
        return PaymentRateResponse(paid = paid, overdue = overdue, pending = sent, total = total)
    }

    private fun getSuspendedAthleteCount(): Long {
        val today = LocalDate.now()
        // Athletes directly suspended
        val directlySuspendedIds = feeSuspensionRepository.findAll()
            .filter { it.athlete != null && it.isActiveOn(today) }
            .mapNotNull { it.athlete?.id }
            .toSet()

        // Athletes whose parent is suspended (cascade)
        val suspendedParentIds = feeSuspensionRepository.findAll()
            .filter { it.parent != null && it.isActiveOn(today) }
            .mapNotNull { it.parent?.id }
            .toSet()

        val parentCascadedIds = if (suspendedParentIds.isNotEmpty()) {
            athleteRepository.findAll()
                .filter { it.parent.id in suspendedParentIds }
                .mapNotNull { it.id }
                .toSet()
        } else {
            emptySet()
        }

        return (directlySuspendedIds + parentCascadedIds).size.toLong()
    }

    private fun getCreditBalanceOutstanding(): BigDecimal {
        return parentCreditRepository.findAll()
            .filter { it.remaining > BigDecimal.ZERO }
            .sumOf { it.remaining }
    }

    private fun getRevenuePerMonth(): List<MonthlyRevenueResponse> {
        return invoiceRepository.getRevenuePerMonth()
            .take(MONTHS_LIMIT)
            .map { row ->
                MonthlyRevenueResponse(
                    month = row[0] as String,
                    revenue = row[1] as BigDecimal,
                )
            }
    }

    private fun getRevenuePerSport(): List<SportRevenueResponse> {
        return invoiceLineItemRepository.getRevenuePerSport()
            .map { row ->
                SportRevenueResponse(
                    sport = row[0] as String,
                    revenue = row[1] as BigDecimal,
                )
            }
    }

    private fun getTopDebtors(): List<DebtorResponse> {
        return invoiceRepository.getDebtPerParent()
            .take(DEBTORS_LIMIT)
            .map { row ->
                DebtorResponse(
                    parentId = row[0].toString(),
                    parentName = row[1] as String,
                    amountOwed = row[2] as BigDecimal,
                )
            }
    }

    companion object {
        private const val MONTHS_LIMIT = 12
        private const val DEBTORS_LIMIT = 10
    }
}
