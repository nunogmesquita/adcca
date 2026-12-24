package pt.adcca.service

import java.math.BigDecimal
import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.repository.ShopOrderRepository
import pt.adcca.repository.ShopRefundRepository

/** Money the Loja brought in on [date], or gave back when [amount] is negative. */
data class ShopMovement(val date: LocalDate, val orderNumber: String, val amount: BigDecimal)

/**
 * The Loja's sales as Financeiro counts them: each order on the day it was paid, less what was given
 * back on the day it was. Extra payments never settled an order, so they count neither way. Amounts
 * are what buyers paid, before ifthenpay's fees.
 */
@Service
class ShopSales(
    private val orderRepository: ShopOrderRepository,
    private val refundRepository: ShopRefundRepository,
    private val clock: Clock,
) {

    /** From [from] to [to], both included, in date order. */
    @Transactional(readOnly = true)
    fun between(from: LocalDate, to: LocalDate): List<ShopMovement> {
        val start = from.atStartOfDay(clock.zone).toInstant()
        val end = to.plusDays(1).atStartOfDay(clock.zone).toInstant()
        val sales = orderRepository.findByPaidAtGreaterThanEqualAndPaidAtLessThan(start, end)
            .map { ShopMovement(dayOf(it.paidAt!!), it.orderNumber, it.totalAmount) }
        val refunds = refundRepository.findByRefundedAtGreaterThanEqualAndRefundedAtLessThan(start, end)
            .filter { it.source.ofTheSale }
            .map { ShopMovement(dayOf(it.refundedAt!!), it.order.orderNumber, it.amount.negate()) }
        return (sales + refunds).sortedBy { it.date }
    }

    private fun dayOf(moment: Instant): LocalDate = moment.atZone(clock.zone).toLocalDate()
}
