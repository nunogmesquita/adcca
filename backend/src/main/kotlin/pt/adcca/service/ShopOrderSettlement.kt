package pt.adcca.service

import java.util.UUID
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.ShopOrder
import pt.adcca.model.ShopRefundSource
import pt.adcca.model.TransactionStatus
import pt.adcca.repository.EquipmentItemRepository
import pt.adcca.repository.IfthenpayTransactionRepository
import pt.adcca.repository.ShopOrderRepository

/**
 * What a confirmed payment does to a Loja order: it settles the order, or, when the order can't take it
 * (already paid, cancelled, or lapsed with an article no longer on sale), it is owed back to the buyer.
 * The caller holds the order's row lock and has checked the payment itself ([PaymentSettlementService]).
 */
@Component
class ShopOrderSettlement(
    private val orderRepository: ShopOrderRepository,
    private val transactionRepository: IfthenpayTransactionRepository,
    private val itemRepository: EquipmentItemRepository,
    private val refunds: ShopRefundService,
    private val emailService: EmailService,
) {

    private val log = LoggerFactory.getLogger(ShopOrderSettlement::class.java)

    fun apply(order: ShopOrder, instrument: IfthenpayTransaction): SettlementOutcome {
        val problem = whyOrderCannotTakeIt(order, instrument)
        return if (problem == null) markPaid(order, instrument) else oweBack(order, instrument, problem)
    }

    private fun whyOrderCannotTakeIt(order: ShopOrder, instrument: IfthenpayTransaction): String? = when {
        order.paidAt != null -> "a encomenda já estava paga"
        order.status == EquipmentOrderStatus.CANCELLED -> "a encomenda foi cancelada"
        // Paid in time and only learnt about later is fine; paid late needs the articles still on sale.
        instrument.paidAt!!.isAfter(order.expiresAt) && !stillOnSale(order) ->
            "a encomenda já tinha terminado e há artigos que deixaram de estar à venda"
        else -> null
    }

    private fun stillOnSale(order: ShopOrder): Boolean {
        val items = itemRepository.findAllById(order.items.map { UUID.fromString(it.itemId) })
            .associateBy { it.id.toString() }
        return order.items.all { line -> items[line.itemId]?.let { ShopArticles.isOnSale(it, line.size) } == true }
    }

    private fun markPaid(order: ShopOrder, instrument: IfthenpayTransaction): SettlementOutcome {
        instrument.status = TransactionStatus.PAID
        transactionRepository.save(instrument)
        transactionRepository.findAllByShopOrderIdAndStatus(order.id!!, TransactionStatus.PENDING)
            .filter { it.id != instrument.id }
            .forEach {
                it.status = TransactionStatus.SUPERSEDED
                transactionRepository.save(it)
            }
        order.paidAt = instrument.paidAt
        refunds.refreshPaymentStatus(order)
        orderRepository.save(order)
        log.info("Loja order {} paid via {} ({})", order.orderNumber, instrument.method, instrument.orderId)
        emailService.sendShopOrderPaid(order)
        return SettlementOutcome.PAID
    }

    private fun oweBack(order: ShopOrder, instrument: IfthenpayTransaction, reason: String): SettlementOutcome {
        instrument.status = TransactionStatus.CREDITED
        transactionRepository.save(instrument)
        refunds.owe(
            order = order,
            source = ShopRefundSource.EXTRA_PAYMENT,
            amount = instrument.amount,
            reason = "Pagamento ${instrument.method} ${instrument.orderId} sem efeito: $reason",
        )
        log.warn(
            "Payment {} could not settle Loja order {} ({}); {} owed back by hand",
            instrument.orderId,
            order.orderNumber,
            reason,
            instrument.amount,
        )
        emailService.sendShopPaymentOwedBack(order, instrument.amount, reason)
        return SettlementOutcome.CREDITED
    }
}
