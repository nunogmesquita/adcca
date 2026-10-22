package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.UUID
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.EquipmentItem
import pt.adcca.model.EquipmentOrder
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.OrderItem
import pt.adcca.model.PaymentStatus
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EquipmentItemRepository
import pt.adcca.repository.EquipmentKitGroupRepository
import pt.adcca.repository.EquipmentOrderRepository

@Service
class EquipmentOrderService(
    private val equipmentOrderRepository: EquipmentOrderRepository,
    private val equipmentItemRepository: EquipmentItemRepository,
    private val athleteRepository: AthleteRepository,
    private val coachRepository: CoachRepository,
    private val kitGroupRepository: EquipmentKitGroupRepository,
    private val emailService: EmailService,
) {

    /** Delay between consecutive bulk sends to stay within the SES send rate. Field-injected so tests default to 0. */
    @Value($$"${app.email.bulk-throttle-millis:200}")
    private var sendThrottleMillis: Long = 0

    @Transactional
    fun createOrder(
        athleteId: UUID?,
        coachId: UUID?,
        recipientName: String?,
        items: List<OrderItemRequest>,
    ): EquipmentOrder {
        // At least one recipient must be specified
        if (athleteId == null && coachId == null && recipientName.isNullOrBlank()) {
            throw BadRequestException(Messages.EQUIPMENT_RECIPIENT_REQUIRED)
        }

        if (items.isEmpty()) {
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

        val orderItems = items.map { req -> buildOrderItem(req) }
        val pricing = KitPricing.priceOrder(orderItems, equipmentItemRepository, kitGroupRepository)
        val billingMonth = calculateBillingMonth()

        val order = EquipmentOrder(
            athlete = athlete,
            parent = parent,
            coach = coach,
            recipientName = recipientName,
            items = orderItems,
            kits = pricing.kits,
            totalAmount = pricing.total,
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
            val itemLabels = orderItems.filter { it.quantity > 0 }.map { "${it.name} x${it.quantity}" }
            emailService.sendEquipmentConfirmation(parent, athlete.name, itemLabels)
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
    fun listByParentAndMonth(parentId: UUID, billingMonth: String): List<EquipmentOrder> =
        equipmentOrderRepository.findByParentIdAndBillingMonth(parentId, billingMonth)

    @Transactional(readOnly = true)
    fun listAll(): List<EquipmentOrder> =
        equipmentOrderRepository.findAllByOrderByCreatedAtDesc()

    /**
     * Orders belonging to the given season. An order has no season column, so it is attributed by
     * its [EquipmentOrder.billingMonth] (yyyy-MM): the order belongs to the season whose financial
     * window (1 Sep – 31 Aug, see [SeasonDateWindow]) contains that month. This yields exactly one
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

    @Transactional
    fun updateStatus(orderId: UUID, newStatus: EquipmentOrderStatus): EquipmentOrder {
        val order = findById(orderId)
        order.status = newStatus
        return equipmentOrderRepository.save(order)
    }

    @Transactional
    fun updatePaymentStatus(orderId: UUID, newPaymentStatus: PaymentStatus): EquipmentOrder {
        val order = findById(orderId)
        order.paymentStatus = newPaymentStatus
        return equipmentOrderRepository.save(order)
    }

    @Transactional
    fun overrideAmount(orderId: UUID, amount: BigDecimal?, reason: String?): EquipmentOrder {
        val order = findById(orderId)
        order.overrideAmount = amount
        order.overrideReason = reason?.trim()?.ifBlank { null }
        return equipmentOrderRepository.save(order)
    }

    @Transactional
    fun updateItems(orderId: UUID, items: List<OrderItemRequest>): EquipmentOrder {
        if (items.isEmpty()) {
            throw BadRequestException(Messages.EQUIPMENT_SELECT_MINIMUM_QUANTITY)
        }
        val order = findById(orderId)
        val orderItems = items.map { req -> buildOrderItem(req) }
        val pricing = KitPricing.priceOrder(orderItems, equipmentItemRepository, kitGroupRepository)
        order.items = orderItems
        order.kits = pricing.kits
        order.totalAmount = pricing.total
        return equipmentOrderRepository.save(order)
    }

    /**
     * Sends "ready for pickup at HQ" emails for the given orders (one id for the single-order case).
     *
     * Best-effort: resolves each order's recipient (parent for athlete orders, coach for coach
     * orders) and skips free-text / email-less recipients. Successfully-emailed orders get their
     * [EquipmentOrder.pickupEmailSentAt] stamped. Returns a per-outcome summary. Sends are throttled
     * to stay within the SES account send rate.
     */
    @Transactional
    fun sendPickupEmails(ids: List<UUID>): PickupEmailResult {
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
            if (recipient == null) {
                skipped++
                continue
            }

            // Throttle between actual send attempts to respect the SES send rate.
            if (!first) throttle()
            first = false

            val itemLabels = order.items.filter { it.quantity > 0 }.map { "${it.name} x${it.quantity}" }
            val dispatched = runCatching {
                emailService.sendEquipmentPickupReady(recipient.email, recipient.name, itemLabels)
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
    fun bulkUpdate(
        ids: List<UUID>,
        status: EquipmentOrderStatus?,
        paymentStatus: PaymentStatus?,
    ): List<EquipmentOrder> {
        if (status == null && paymentStatus == null) {
            throw BadRequestException(Messages.EQUIPMENT_UPDATE_ERROR)
        }
        val orders = equipmentOrderRepository.findAllById(ids)
        if (orders.size != ids.size) {
            throw NotFoundException(Messages.EQUIPMENT_ORDERS_NOT_FOUND)
        }
        for (order in orders) {
            status?.let { order.status = it }
            paymentStatus?.let { order.paymentStatus = it }
        }
        return equipmentOrderRepository.saveAll(orders)
    }

    private fun buildOrderItem(req: OrderItemRequest): OrderItem {
        val item = equipmentItemRepository.findById(UUID.fromString(req.itemId))
            .orElseThrow { NotFoundException(Messages.EQUIPMENT_ITEM_NOT_FOUND.format(req.itemId)) }
        if (!item.active) {
            throw BadRequestException(Messages.EQUIPMENT_ITEM_INACTIVE.format(item.name))
        }
        if (req.quantity < 1) {
            throw BadRequestException(Messages.EQUIPMENT_QUANTITY_MIN)
        }
        validateSize(item, req.size)
        return OrderItem(
            itemId = item.id.toString(),
            name = item.name,
            quantity = req.quantity,
            price = item.price,
            size = req.size,
            isKitItem = item.isKitItem,
            kitGroup = item.kitGroup,
        )
    }

    private fun validateSize(item: EquipmentItem, size: String?) {
        val availableSizes = item.availableSizes
        if (!availableSizes.isNullOrEmpty()) {
            if (size.isNullOrBlank()) {
                throw BadRequestException(Messages.EQUIPMENT_SIZE_REQUIRED.format(item.name))
            }
            if (size !in availableSizes) {
                throw BadRequestException(Messages.EQUIPMENT_SIZE_INVALID.format(size, item.name))
            }
        }
    }

    private fun calculateBillingMonth(): String {
        val nextMonth = LocalDate.now().plusMonths(1)
        return nextMonth.format(DateTimeFormatter.ofPattern("yyyy-MM"))
    }
}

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
