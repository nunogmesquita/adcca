package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.UUID
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.BusinessTime
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.EquipmentOrder
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.OrderItem
import pt.adcca.model.PaymentStatus
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EquipmentOrderRepository
import pt.adcca.repository.InvoiceLineItemRepository

@Service
class EquipmentOrderService(
    private val equipmentOrderRepository: EquipmentOrderRepository,
    private val athleteRepository: AthleteRepository,
    private val coachRepository: CoachRepository,
    private val orderLineBuilder: EquipmentOrderLineBuilder,
    private val emailService: EmailService,
    private val invoiceLineItemRepository: InvoiceLineItemRepository,
    private val invoiceAdjustmentService: InvoiceAdjustmentService,
) {

    /** Delay between consecutive bulk sends to stay within the SES send rate. Field-injected so tests default to 0. */
    @Value($$"${app.email.bulk-throttle-millis:200}")
    private var sendThrottleMillis: Long = 0

    @Transactional
    fun createOrder(
        athleteId: UUID?,
        coachId: UUID?,
        recipientName: String?,
        kits: List<OrderKitRequest>,
        items: List<OrderItemRequest>,
    ): EquipmentOrder {
        // At least one recipient must be specified
        if (athleteId == null && coachId == null && recipientName.isNullOrBlank()) {
            throw BadRequestException(Messages.EQUIPMENT_RECIPIENT_REQUIRED)
        }

        if (kits.isEmpty() && items.isEmpty()) {
            throw BadRequestException(Messages.EQUIPMENT_SELECT_MINIMUM_QUANTITY)
        }

        val athlete = athleteId?.let {
            athleteRepository.findById(it)
                .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(it)) }
        }

        val coach = coachId?.let {
            coachRepository.findById(it)
                .orElseThrow { NotFoundException(Messages.COACH_NOT_FOUND.format(it)) }
        }

        val parent = athlete?.parent

        val built = orderLineBuilder.build(kits, items)
        val billingMonth = calculateBillingMonth()

        val order = EquipmentOrder(
            athlete = athlete,
            parent = parent,
            coach = coach,
            recipientName = recipientName,
            items = built.items,
            kits = built.kits,
            totalAmount = built.total,
            billingMonth = billingMonth,
            status = EquipmentOrderStatus.PENDING,
            paymentStatus = PaymentStatus.NOT_INVOICED,
        )
        val saved = equipmentOrderRepository.save(order)
        // Force lazy proxy initialization for response mapping
        saved.athlete?.name
        saved.parent?.name
        saved.coach?.name

        // Send confirmation email (only for athlete orders with parent)
        if (parent != null) {
            emailService.sendEquipmentConfirmation(parent, athlete.name, EquipmentEmailLines.of(saved))
        }

        return saved
    }

    @Transactional(readOnly = true)
    fun listByAthlete(athleteId: UUID): List<EquipmentOrder> =
        equipmentOrderRepository.findByAthleteId(athleteId)

    @Transactional(readOnly = true)
    fun listByParent(parentId: UUID): List<EquipmentOrder> =
        equipmentOrderRepository.findByParentId(parentId)

    @Transactional(readOnly = true)
    fun listByCoach(coachId: UUID): List<EquipmentOrder> =
        equipmentOrderRepository.findByCoachId(coachId)

    @Transactional(readOnly = true)
    fun listBillable(parentId: UUID, billingMonth: String): List<EquipmentOrder> =
        equipmentOrderRepository.findBillable(parentId, billingMonth)

    @Transactional(readOnly = true)
    fun listAll(): List<EquipmentOrder> =
        equipmentOrderRepository.findAllByOrderByCreatedAtDesc()

    /**
     * Orders belonging to the given season. An order has no season column, so it is attributed by
     * its [EquipmentOrder.billingMonth] (yyyy-MM): the order belongs to the season whose financial
     * window (1 Aug – 31 Jul, see [SeasonDateWindow]) contains that month. This yields exactly one
     * season per order and, for athlete orders placed during the enrolled season, lines up with the
     * athlete's enrollment season.
     */
    @Transactional(readOnly = true)
    fun listBySeason(season: String): List<EquipmentOrder> {
        val (start, end) = SeasonDateWindow.resolve(season)
        return equipmentOrderRepository.findAllByOrderByCreatedAtDesc().filter { order ->
            val monthStart = runCatching {
                LocalDate.parse("${order.billingMonth}-01")
            }.getOrNull() ?: return@filter false
            !monthStart.isBefore(start) && !monthStart.isAfter(end)
        }
    }

    @Transactional(readOnly = true)
    fun findById(orderId: UUID): EquipmentOrder =
        equipmentOrderRepository.findById(orderId)
            .orElseThrow { NotFoundException(Messages.EQUIPMENT_ORDER_NOT_FOUND.format(orderId)) }

    /**
     * Deletes the order, whatever its status. Its charges come off unpaid invoices (an invoice left
     * with nothing to pay is cancelled); an order on a paid invoice has to be cancelled instead.
     */
    @Transactional
    fun deleteOrder(orderId: UUID) {
        val order = findById(orderId)
        EquipmentDelivery.requireNoDeliveries(order)
        invoiceAdjustmentService.removeChargesBeforeDeletion(
            invoiceLineItemRepository.findByEquipmentOrderId(orderId),
            paidMessage = Messages.EQUIPMENT_ORDER_PAID_CANCEL_FIRST,
        )
        equipmentOrderRepository.delete(order)
    }

    @Transactional
    fun updateStatus(orderId: UUID, newStatus: EquipmentOrderStatus): EquipmentOrder {
        val order = findById(orderId)
        EquipmentDelivery.applyManualStatus(order, newStatus, BusinessTime.today())
        return equipmentOrderRepository.save(order)
    }

    /** Ticks (or unticks) the order lines at [lineIndexes] as handed over; the status follows. */
    @Transactional
    fun setLinesDelivered(orderId: UUID, lineIndexes: List<Int>, delivered: Boolean): EquipmentOrder {
        val order = findById(orderId)
        EquipmentDelivery.setDelivered(order, lineIndexes.toSet(), delivered, BusinessTime.today())
        return equipmentOrderRepository.save(order)
    }

    @Transactional
    fun overrideAmount(orderId: UUID, amount: BigDecimal?, reason: String?): EquipmentOrder {
        val order = findById(orderId)
        if (amount != null && amount.signum() < 0) throw BadRequestException(Messages.VALUE_NOT_NEGATIVE)
        // The invoice already carries the old amount: change it there (cancel and reissue) instead.
        val invoiced = order.paymentStatus != PaymentStatus.NOT_INVOICED
        if (invoiced) throw BadRequestException(Messages.EQUIPMENT_OVERRIDE_INVOICED)
        order.overrideAmount = amount
        order.overrideReason = reason?.trim()?.ifBlank { null }
        return equipmentOrderRepository.save(order)
    }

    @Transactional
    fun updateItems(orderId: UUID, kits: List<OrderKitRequest>, items: List<OrderItemRequest>): EquipmentOrder {
        val order = findById(orderId)
        // The invoice already carries the old total: a new item would never be billed, and a
        // removed one would stay charged. Change it there (cancel and reissue) instead.
        if (order.paymentStatus != PaymentStatus.NOT_INVOICED) {
            throw BadRequestException(Messages.EQUIPMENT_ITEMS_INVOICED)
        }
        val built = orderLineBuilder.build(kits, items, order.items, order.kits)
        val hadDeliveries = EquipmentDelivery.hasDeliveries(order)
        order.items = EquipmentDelivery.carryOver(order.items, built.items)
        order.kits = built.kits
        order.totalAmount = built.total
        if (hadDeliveries) order.status = EquipmentDelivery.statusAfterTicks(order)
        return equipmentOrderRepository.save(order)
    }

    /**
     * Sends "ready for pickup at HQ" emails for the given orders (one id for the single-order case).
     *
     * Best-effort: resolves each order's recipient (parent for athlete orders, coach for coach
     * orders) and skips free-text / email-less recipients. Successfully-emailed orders get their
     * [EquipmentOrder.pickupEmailSentAt] stamped. Returns a per-outcome summary. Sends are throttled
     * to stay within the SES account send rate.
     *
     * Each email lists the lines still to hand over, or only [lineIndexes] of them when given (single
     * order: the admin leaves out what hasn't arrived yet). An order with nothing left is skipped.
     */
    @Transactional
    fun sendPickupEmails(ids: List<UUID>, lineIndexes: List<Int>? = null): PickupEmailResult {
        val orders = equipmentOrderRepository.findAllById(ids)
        if (orders.size != ids.size) {
            throw NotFoundException(Messages.EQUIPMENT_ORDERS_NOT_FOUND)
        }

        var sent = 0
        var skipped = 0
        var failed = 0
        var first = true

        for (order in orders) {
            val recipient = resolveRecipient(order)
            val lines = pickupLines(order, lineIndexes)
            if (recipient == null || lines.isEmpty()) {
                skipped++
                continue
            }

            // Throttle between actual send attempts to respect the SES send rate.
            if (!first) throttle()
            first = false

            val dispatched = runCatching {
                emailService.sendEquipmentPickupReady(
                    recipient.email,
                    recipient.name,
                    EquipmentEmailLines.of(order, lines),
                )
            }.getOrDefault(false)

            if (dispatched) {
                order.pickupEmailSentAt = Instant.now()
                equipmentOrderRepository.save(order)
                sent++
            } else {
                failed++
            }
        }

        return PickupEmailResult(sent = sent, skipped = skipped, failed = failed)
    }

    private fun pickupLines(order: EquipmentOrder, lineIndexes: List<Int>?): List<OrderItem> {
        if (lineIndexes != null && lineIndexes.any { it !in order.items.indices }) {
            throw BadRequestException(Messages.EQUIPMENT_DELIVERY_LINE_INVALID)
        }
        return order.items.filterIndexed { i, line ->
            !line.delivered && (lineIndexes == null || i in lineIndexes)
        }
    }

    private fun resolveRecipient(order: EquipmentOrder): PickupRecipient? {
        val parentEmail = order.parent?.email
        if (order.parent != null && !parentEmail.isNullOrBlank()) {
            return PickupRecipient(parentEmail, order.parent!!.name)
        }
        val coachEmail = order.coach?.email
        if (order.coach != null && !coachEmail.isNullOrBlank()) {
            return PickupRecipient(coachEmail, order.coach!!.name)
        }
        return null
    }

    private fun throttle() {
        if (sendThrottleMillis > 0) {
            Thread.sleep(sendThrottleMillis)
        }
    }

    @Transactional
    fun bulkUpdate(ids: List<UUID>, status: EquipmentOrderStatus): List<EquipmentOrder> {
        val orders = equipmentOrderRepository.findAllById(ids)
        if (orders.size != ids.size) {
            throw NotFoundException(Messages.EQUIPMENT_ORDERS_NOT_FOUND)
        }
        val today = BusinessTime.today()
        orders.forEach { EquipmentDelivery.applyManualStatus(it, status, today) }
        return equipmentOrderRepository.saveAll(orders)
    }

    private fun calculateBillingMonth(): String {
        val nextMonth = BusinessTime.today().plusMonths(1)
        return nextMonth.format(DateTimeFormatter.ofPattern("yyyy-MM"))
    }
}

/** [quantity] complete kits named [kitName]; [sizes] maps each sized item's id to the size chosen. */
data class OrderKitRequest(
    val kitName: String,
    val quantity: Int = 1,
    val sizes: Map<String, String?> = emptyMap(),
)

data class OrderItemRequest(
    val itemId: String,
    val quantity: Int = 1,
    val size: String? = null,
)

/** Outcome of a (bulk or single) pickup-email dispatch. */
data class PickupEmailResult(
    val sent: Int,
    val skipped: Int,
    val failed: Int,
)

private data class PickupRecipient(
    val email: String,
    val name: String,
)
