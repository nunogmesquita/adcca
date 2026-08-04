package pt.adcca.service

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
import pt.adcca.repository.EquipmentOrderRepository
import java.math.BigDecimal
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.UUID

@Service
class EquipmentOrderService(
    private val equipmentOrderRepository: EquipmentOrderRepository,
    private val equipmentItemRepository: EquipmentItemRepository,
    private val athleteRepository: AthleteRepository,
    private val coachRepository: CoachRepository,
    private val emailService: EmailService,
) {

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
        val totalAmount = orderItems.sumOf { it.price.multiply(BigDecimal(it.quantity)) }
        val billingMonth = calculateBillingMonth()

        val order = EquipmentOrder(
            athlete = athlete,
            parent = parent,
            coach = coach,
            recipientName = recipientName,
            items = orderItems,
            totalAmount = totalAmount,
            billingMonth = billingMonth,
            status = EquipmentOrderStatus.PENDING,
            paymentStatus = PaymentStatus.NOT_INVOICED,
        )
        val saved = equipmentOrderRepository.save(order)
        // Force lazy proxy initialization for response mapping
        saved.athlete?.name
        saved.parent?.name
        saved.coach?.name

        // Send confirmation email (fire-and-forget, only for athlete orders with parent)
        if (parent != null && athlete != null) {
            try {
                val itemLabels = orderItems.filter { it.quantity > 0 }.map { "${it.name} x${it.quantity}" }
                emailService.sendEquipmentConfirmation(parent, athlete.name, itemLabels)
            } catch (@Suppress("TooGenericExceptionCaught") e: Exception) {
                org.slf4j.LoggerFactory.getLogger(EquipmentOrderService::class.java)
                    .error("Failed to send equipment confirmation email to {}", parent.email, e)
            }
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
        val totalAmount = orderItems.sumOf { it.price.multiply(BigDecimal(it.quantity)) }
        order.items = orderItems
        order.totalAmount = totalAmount
        return equipmentOrderRepository.save(order)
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
