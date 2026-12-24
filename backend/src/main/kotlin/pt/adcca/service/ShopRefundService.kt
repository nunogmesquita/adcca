package pt.adcca.service

import java.math.BigDecimal
import java.time.Clock
import java.util.UUID
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.ShopOrder
import pt.adcca.model.ShopPaymentStatus
import pt.adcca.model.ShopRefund
import pt.adcca.model.ShopRefundSource
import pt.adcca.repository.ShopOrderRepository
import pt.adcca.repository.ShopRefundRepository

/** Money owed back to Loja buyers: recorded here, paid back by hand, then ticked as done. */
@Service
class ShopRefundService(
    private val refundRepository: ShopRefundRepository,
    private val orderRepository: ShopOrderRepository,
    private val clock: Clock,
) {

    private val log = LoggerFactory.getLogger(ShopRefundService::class.java)

    @Transactional(readOnly = true)
    fun pending(): List<ShopRefund> = refundRepository.findByRefundedAtIsNullOrderByCreatedAtAsc()

    @Transactional(readOnly = true)
    fun ofOrder(orderId: UUID): List<ShopRefund> = refundRepository.findByOrderIdOrderByCreatedAtAsc(orderId)

    /** Records that [amount] is owed back and moves the order's payment status with it. */
    @Transactional(propagation = Propagation.MANDATORY)
    fun owe(order: ShopOrder, source: ShopRefundSource, amount: BigDecimal, reason: String): ShopRefund {
        if (source.ofTheSale && amount > refundable(order)) {
            throw BadRequestException(Messages.SHOP_REFUND_TOO_MUCH.format(FeriasNotifier.money(refundable(order))))
        }
        val refund = refundRepository.save(ShopRefund(order, source, amount, reason))
        refreshPaymentStatus(order)
        orderRepository.save(order)
        return refund
    }

    /** What is left of the order's payment to give back. */
    fun refundable(order: ShopOrder): BigDecimal {
        if (order.paidAt == null) return BigDecimal.ZERO
        return order.totalAmount.subtract(ofOrder(order.id!!).filter { it.source.ofTheSale }.sumOf { it.amount })
    }

    /** The club gave the money back, by MB WAY or bank transfer. */
    @Transactional
    fun markRefunded(refundId: UUID, by: String): ShopOrder {
        val refund = refundRepository.findById(refundId)
            .orElseThrow { NotFoundException(Messages.SHOP_REFUND_NOT_FOUND) }
        val order = refund.order
        if (refund.refundedAt == null) {
            refund.refundedAt = clock.instant()
            refund.refundedBy = by
            refundRepository.save(refund)
            refreshPaymentStatus(order)
            orderRepository.save(order)
            log.info("Loja refund of {} for order {} marked done", refund.amount, order.orderNumber)
        }
        return order
    }

    /** Por devolver while anything is owed; Devolvida once the whole sale went back; else Paga or Por pagar. */
    fun refreshPaymentStatus(order: ShopOrder) {
        val refunds = ofOrder(order.id!!)
        val saleRefunded = refunds.filter { it.source.ofTheSale }.sumOf { it.amount }
        order.paymentStatus = when {
            refunds.any { it.refundedAt == null } -> ShopPaymentStatus.REFUND_DUE
            order.paidAt != null && saleRefunded < order.totalAmount -> ShopPaymentStatus.PAID
            order.paidAt != null || refunds.isNotEmpty() -> ShopPaymentStatus.REFUNDED
            else -> ShopPaymentStatus.UNPAID
        }
    }

    /** Cancels a paid order's sale: everything not yet given back is owed. */
    @Transactional(propagation = Propagation.MANDATORY)
    fun oweCancelled(order: ShopOrder): BigDecimal {
        check(order.status == EquipmentOrderStatus.CANCELLED) { "Order ${order.id} is not cancelled" }
        val left = refundable(order)
        if (left.signum() > 0) owe(order, ShopRefundSource.CANCELLATION, left, "Encomenda cancelada")
        return left
    }
}
