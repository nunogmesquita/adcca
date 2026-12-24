package pt.adcca.service

import java.math.BigDecimal
import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Component
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.PaymentMethod
import pt.adcca.model.ShopOrder
import pt.adcca.repository.IfthenpayTransactionRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ShopOrderRepository

enum class PaymentState {
    /** Can be paid now. */
    OPEN,
    PAID,

    /** Cancelled, suspended, not issued yet, or an order past its last day. */
    CLOSED,
}

/** What someone pays on our payment page: an [Invoice] or a [ShopOrder]. */
sealed interface PaymentTarget {
    val id: UUID
    val amount: BigDecimal

    /** What ifthenpay shows the payer in their bank's app; plain letters, no names of people. */
    val description: String

    fun state(now: Instant): PaymentState

    data class OfInvoice(val invoice: Invoice) : PaymentTarget {
        override val id: UUID get() = invoice.id!!
        override val amount: BigDecimal get() = invoice.netAmount
        override val description: String
            get() = if (invoice.feriasEditionName() != null) {
                "ADCCA - Ferias Desportivas ${invoice.referenceMonth}"
            } else {
                "ADCCA - Pagamento ${invoice.referenceMonth}"
            }

        override fun state(now: Instant): PaymentState = when (invoice.status) {
            InvoiceStatus.SENT, InvoiceStatus.OVERDUE -> PaymentState.OPEN
            InvoiceStatus.PAID -> PaymentState.PAID
            InvoiceStatus.DRAFT, InvoiceStatus.CANCELLED, InvoiceStatus.SUSPENDED -> PaymentState.CLOSED
        }
    }

    data class OfShopOrder(val order: ShopOrder) : PaymentTarget {
        override val id: UUID get() = order.id!!
        override val amount: BigDecimal get() = order.totalAmount
        override val description: String get() = "ADCCA - Loja ${order.orderNumber}"

        override fun state(now: Instant): PaymentState = when {
            order.status == EquipmentOrderStatus.CANCELLED -> PaymentState.CLOSED
            order.paidAt != null -> PaymentState.PAID
            order.hasLapsed(now) -> PaymentState.CLOSED
            else -> PaymentState.OPEN
        }
    }
}

/** Finds what a payment token opens, and the instruments issued for it. */
@Component
class PaymentTargets(
    private val invoiceRepository: InvoiceRepository,
    private val shopOrderRepository: ShopOrderRepository,
    private val transactionRepository: IfthenpayTransactionRepository,
    private val settingsService: SettingsService,
    private val clock: Clock,
) {

    fun find(token: String): PaymentTarget =
        shopOrderRepository.findByAccessToken(token)?.let(PaymentTarget::OfShopOrder)
            ?: invoiceRepository.findByPaymentToken(token)?.let(PaymentTarget::OfInvoice)
            ?: throw NotFoundException(Messages.PAYMENT_NOT_FOUND)

    /** The same, holding its row until the transaction ends, so payments for it run one at a time. */
    fun lock(token: String): PaymentTarget =
        shopOrderRepository.findIdByAccessToken(token)?.let(shopOrderRepository::findByIdForUpdate)
            ?.let(PaymentTarget::OfShopOrder)
            ?: invoiceRepository.findIdByPaymentToken(token)?.let(invoiceRepository::findByIdForUpdate)
                ?.let(PaymentTarget::OfInvoice)
            ?: throw NotFoundException(Messages.PAYMENT_NOT_FOUND)

    /** Locks what [instrument] was issued for. */
    fun lockOf(instrument: IfthenpayTransaction) {
        instrument.shopOrder?.let { shopOrderRepository.findByIdForUpdate(it.id!!) }
        instrument.invoice?.let { invoiceRepository.findByIdForUpdate(it.id!!) }
    }

    fun instruments(target: PaymentTarget): List<IfthenpayTransaction> = when (target) {
        is PaymentTarget.OfInvoice -> transactionRepository.findAllByInvoiceId(target.id)
        is PaymentTarget.OfShopOrder -> transactionRepository.findAllByShopOrderId(target.id)
    }

    fun newInstrument(target: PaymentTarget, method: PaymentMethod, expiresAt: Instant) = IfthenpayTransaction(
        invoice = (target as? PaymentTarget.OfInvoice)?.invoice,
        shopOrder = (target as? PaymentTarget.OfShopOrder)?.order,
        orderId = transactionRepository.nextOrderId().toString(),
        method = method,
        amount = target.amount,
        expiresAt = expiresAt,
    )

    /** The last day a Multibanco reference issued today can be paid. */
    fun lastDay(target: PaymentTarget): LocalDate = when (target) {
        is PaymentTarget.OfInvoice -> lastDayOf(target.invoice)
        is PaymentTarget.OfShopOrder -> target.order.expiresAt.atZone(clock.zone).toLocalDate().minusDays(1)
    }

    private fun lastDayOf(invoice: Invoice): LocalDate {
        val today = LocalDate.now(clock)
        return maxOf(invoice.dueDate ?: today, today)
            .plusDays(settingsService.getSettings().paymentGraceDays.toLong())
    }
}
