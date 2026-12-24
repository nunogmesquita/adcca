package pt.adcca.service

import java.math.BigDecimal
import java.time.Clock
import java.time.LocalDate
import java.util.UUID
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.OrderItem
import pt.adcca.model.ShopOrder
import pt.adcca.model.ShopRefundSource
import pt.adcca.model.TransactionStatus
import pt.adcca.repository.EquipmentItemRepository
import pt.adcca.repository.IfthenpayTransactionRepository
import pt.adcca.repository.ShopOrderRepository

/**
 * What the club does with Loja orders. Delivery follows the same rules as the club's equipment orders
 * ([EquipmentDelivery]), but only once the order is paid; a cancelled order stays cancelled, because its
 * money is already owed back.
 */
@Service
class ShopOrderAdminService(
    private val orderRepository: ShopOrderRepository,
    private val itemRepository: EquipmentItemRepository,
    private val transactionRepository: IfthenpayTransactionRepository,
    private val refunds: ShopRefundService,
    private val emailService: EmailService,
    private val clock: Clock,
) {

    private val log = LoggerFactory.getLogger(ShopOrderAdminService::class.java)

    /** Delay between consecutive bulk sends to stay within the SES send rate. Tests keep it at 0. */
    @Value($$"${app.email.bulk-throttle-millis:200}")
    private var sendThrottleMillis: Long = 0

    @Transactional(readOnly = true)
    fun list(): List<ShopOrder> = orderRepository.findAllByOrderByCreatedAtDesc()

    @Transactional(readOnly = true)
    fun get(id: UUID): ShopOrder =
        orderRepository.findById(id).orElseThrow { NotFoundException(Messages.SHOP_ORDER_NOT_FOUND) }

    @Transactional
    fun updateStatus(id: UUID, status: EquipmentOrderStatus): ShopOrder = applyStatus(locked(id), status)

    @Transactional
    fun bulkUpdateStatus(ids: List<UUID>, status: EquipmentOrderStatus): List<ShopOrder> =
        // Locked in one order, so two bulk changes can't wait on each other.
        ids.distinct().sorted().map { applyStatus(locked(it), status) }

    @Transactional
    fun setLinesDelivered(id: UUID, lineIndexes: List<Int>, delivered: Boolean): ShopOrder {
        val order = locked(id)
        requirePaid(order)
        EquipmentDelivery.setDelivered(order, lineIndexes.toSet(), delivered, LocalDate.now(clock))
        return orderRepository.save(order)
    }

    /** The buyer picked the wrong size: a line still to hand over changes size, never price. */
    @Transactional
    fun changeSize(id: UUID, lineIndex: Int, size: String): ShopOrder {
        val order = locked(id)
        requireOpen(order)
        val line = order.items.getOrNull(lineIndex)
            ?: throw BadRequestException(Messages.EQUIPMENT_DELIVERY_LINE_INVALID)
        if (line.delivered) throw BadRequestException(Messages.EQUIPMENT_DELIVERY_LINE_LOCKED.format(line.name))
        val sizes = itemRepository.findById(UUID.fromString(line.itemId)).orElse(null)?.availableSizes.orEmpty()
        if (size !in sizes) throw BadRequestException(Messages.EQUIPMENT_SIZE_INVALID.format(size, line.name))
        order.items = order.items.mapIndexed { i, old -> if (i == lineIndex) old.copy(size = size) else old }
        return orderRepository.save(order)
    }

    /** Corrects a mistyped contact. A new email gets the message the wrong one missed. */
    @Transactional
    fun updateContact(id: UUID, name: String, email: String, phone: String): ShopOrder {
        val order = locked(id)
        if (order.anonymizedAt != null) throw BadRequestException(Messages.SHOP_ORDER_ERASED)
        val emailChanged = !email.trim().equals(order.buyerEmail, ignoreCase = true)
        order.buyerName = name.trim()
        order.buyerEmail = email.trim()
        order.buyerPhone = phone
        val saved = orderRepository.save(order)
        if (emailChanged && order.status != EquipmentOrderStatus.CANCELLED) resendLastNews(saved)
        return saved
    }

    private fun resendLastNews(order: ShopOrder) {
        if (order.paidAt != null) {
            emailService.sendShopOrderPaid(order)
            return
        }
        if (order.hasLapsed(clock.instant())) return
        transactionRepository.findAllByShopOrderIdAndStatus(order.id!!, TransactionStatus.PENDING)
            .firstOrNull { it.reference != null }
            ?.let { emailService.sendShopOrderReference(order, it) }
    }

    /** The buyer brought something back: [amount] of the order is owed to them. */
    @Transactional
    fun recordReturn(id: UUID, amount: BigDecimal, reason: String): ShopOrder {
        val order = locked(id)
        requirePaid(order)
        refunds.owe(order, ShopRefundSource.RETURN, amount, reason.trim())
        return order
    }

    /**
     * Sends "ready for pick-up" for each paid order, listing what is still to hand over, or only
     * [lineIndexes] of it (single order). Orders with nothing to collect or no email are skipped.
     */
    @Transactional
    fun sendPickupEmails(ids: List<UUID>, lineIndexes: List<Int>? = null): PickupEmailResult {
        val orders = ids.distinct().map(::get)
        var sent = 0
        var failed = 0
        val sendable = orders.mapNotNull { order ->
            val lines = pickupLines(order, lineIndexes)
            val ready = order.paidAt != null && order.status != EquipmentOrderStatus.CANCELLED && lines.isNotEmpty()
            if (ready && order.buyerEmail != null) order to lines else null
        }
        sendable.forEachIndexed { index, (order, lines) ->
            // Between sends only, to respect the SES send rate.
            if (index > 0 && sendThrottleMillis > 0) Thread.sleep(sendThrottleMillis)
            val dispatched = emailService.sendShopOrderPickupReady(order, lines)
            if (dispatched) {
                order.pickupEmailSentAt = clock.instant()
                orderRepository.save(order)
                sent++
            } else {
                failed++
            }
        }
        return PickupEmailResult(sent = sent, skipped = orders.size - sendable.size, failed = failed)
    }

    /** Erases name, email and phone at the buyer's request; what was bought and paid stays. */
    @Transactional
    fun erasePersonalData(id: UUID): ShopOrder {
        val order = locked(id)
        val open = order.paidAt != null && order.status !in CLOSED
        if (open || refunds.ofOrder(id).any { it.refundedAt == null }) {
            throw BadRequestException(Messages.SHOP_ERASE_OPEN)
        }
        erase(order)
        return orderRepository.save(order)
    }

    /** Erases the buyers of orders that were never paid, [KEEP_UNPAID_DAYS] days after they lapsed. */
    @Transactional
    fun eraseLapsed(): Int {
        val lapsed = orderRepository.findUnpaidToErase(
            clock.instant().minus(KEEP_UNPAID_DAYS, java.time.temporal.ChronoUnit.DAYS),
        )
        lapsed.forEach(::erase)
        orderRepository.saveAll(lapsed)
        return lapsed.size
    }

    private fun erase(order: ShopOrder) {
        order.buyerName = null
        order.buyerEmail = null
        order.buyerPhone = null
        order.anonymizedAt = clock.instant()
    }

    private fun applyStatus(order: ShopOrder, status: EquipmentOrderStatus): ShopOrder {
        if (status == order.status) return order
        requireOpen(order)
        if (status != EquipmentOrderStatus.CANCELLED) requirePaid(order)
        EquipmentDelivery.applyManualStatus(order, status, LocalDate.now(clock))
        orderRepository.save(order)
        if (status == EquipmentOrderStatus.CANCELLED) onCancelled(order)
        return order
    }

    private fun onCancelled(order: ShopOrder) {
        transactionRepository.findAllByShopOrderIdAndStatus(order.id!!, TransactionStatus.PENDING).forEach {
            it.status = TransactionStatus.SUPERSEDED
            transactionRepository.save(it)
        }
        val owed = refunds.oweCancelled(order)
        log.info("Loja order {} cancelled; {} owed back", order.orderNumber, owed)
        emailService.sendShopOrderCancelled(order, owed)
    }

    private fun pickupLines(order: ShopOrder, lineIndexes: List<Int>?): List<OrderItem> {
        if (lineIndexes != null && lineIndexes.any { it !in order.items.indices }) {
            throw BadRequestException(Messages.EQUIPMENT_DELIVERY_LINE_INVALID)
        }
        return order.items.filterIndexed { i, line -> !line.delivered && (lineIndexes == null || i in lineIndexes) }
    }

    private fun locked(id: UUID): ShopOrder =
        orderRepository.findByIdForUpdate(id) ?: throw NotFoundException(Messages.SHOP_ORDER_NOT_FOUND)

    private fun requirePaid(order: ShopOrder) {
        if (order.paidAt == null) throw BadRequestException(Messages.SHOP_ORDER_NOT_PAID)
    }

    private fun requireOpen(order: ShopOrder) {
        if (order.status == EquipmentOrderStatus.CANCELLED) throw BadRequestException(Messages.SHOP_ORDER_CANCELLED)
    }

    private companion object {
        const val KEEP_UNPAID_DAYS = 30L
        val CLOSED = setOf(EquipmentOrderStatus.COMPLETED, EquipmentOrderStatus.CANCELLED)
    }
}
