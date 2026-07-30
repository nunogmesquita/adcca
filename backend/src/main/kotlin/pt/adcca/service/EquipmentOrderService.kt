package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EquipmentItem
import pt.adcca.model.EquipmentOrder
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.OrderItem
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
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
    private val enrollmentRepository: EnrollmentRepository,
) {

    @Transactional
    fun createOrder(athleteId: UUID, items: List<OrderItemRequest>): EquipmentOrder {
        val athlete = athleteRepository.findById(athleteId)
            .orElseThrow { NotFoundException("Atleta não encontrado: $athleteId") }

        validateAthleteHasActiveEnrollments(athleteId)

        if (items.isEmpty()) {
            throw BadRequestException("Deve selecionar pelo menos um artigo")
        }

        val orderItems = items.map { req -> buildOrderItem(req) }
        val totalAmount = orderItems.sumOf { it.price.multiply(BigDecimal(it.quantity)) }
        val billingMonth = calculateBillingMonth()

        val order = EquipmentOrder(
            athlete = athlete,
            parent = athlete.parent,
            items = orderItems,
            totalAmount = totalAmount,
            billingMonth = billingMonth,
            status = EquipmentOrderStatus.PENDING,
        )
        val saved = equipmentOrderRepository.save(order)
        // Force lazy proxy initialization for response mapping
        saved.athlete.name
        saved.parent.name
        return saved
    }

    @Transactional(readOnly = true)
    fun listByAthlete(athleteId: UUID): List<EquipmentOrder> =
        equipmentOrderRepository.findByAthleteId(athleteId)

    @Transactional(readOnly = true)
    fun listByParent(parentId: UUID): List<EquipmentOrder> =
        equipmentOrderRepository.findByParentId(parentId)

    @Transactional(readOnly = true)
    fun listByParentAndMonth(parentId: UUID, billingMonth: String): List<EquipmentOrder> =
        equipmentOrderRepository.findByParentIdAndBillingMonth(parentId, billingMonth)

    @Transactional(readOnly = true)
    fun listAll(): List<EquipmentOrder> =
        equipmentOrderRepository.findAllByOrderByCreatedAtDesc()

    @Transactional(readOnly = true)
    fun findById(orderId: UUID): EquipmentOrder =
        equipmentOrderRepository.findById(orderId)
            .orElseThrow { NotFoundException("Encomenda não encontrada: $orderId") }

    @Transactional
    fun updateStatus(orderId: UUID, newStatus: EquipmentOrderStatus): EquipmentOrder {
        val order = findById(orderId)
        validateStatusTransition(order.status, newStatus)
        order.status = newStatus
        return equipmentOrderRepository.save(order)
    }

    private fun validateStatusTransition(current: EquipmentOrderStatus, target: EquipmentOrderStatus) {
        val allowed = when (current) {
            EquipmentOrderStatus.PENDING -> setOf(EquipmentOrderStatus.AWAITING, EquipmentOrderStatus.CANCELLED)
            EquipmentOrderStatus.AWAITING -> setOf(EquipmentOrderStatus.COMPLETED, EquipmentOrderStatus.CANCELLED)
            EquipmentOrderStatus.COMPLETED, EquipmentOrderStatus.CANCELLED -> emptySet()
        }
        if (target !in allowed) {
            throw BadRequestException("Transição de estado inválida: ${current.name} → ${target.name}")
        }
    }

    private fun validateAthleteHasActiveEnrollments(athleteId: UUID) {
        val activeEnrollments = enrollmentRepository.findByAthleteId(athleteId)
            .filter { it.status == EnrollmentStatus.ACTIVE }
        if (activeEnrollments.isEmpty()) {
            throw BadRequestException("Atleta não tem inscrições ativas na ADCCA")
        }
    }

    private fun buildOrderItem(req: OrderItemRequest): OrderItem {
        val item = equipmentItemRepository.findById(UUID.fromString(req.itemId))
            .orElseThrow { NotFoundException("Artigo não encontrado: ${req.itemId}") }
        if (req.quantity < 1) {
            throw BadRequestException("Quantidade deve ser pelo menos 1")
        }
        validateSize(item, req.size)
        return OrderItem(
            itemId = item.id.toString(),
            name = item.name,
            quantity = req.quantity,
            price = item.price,
            size = req.size,
        )
    }

    private fun validateSize(item: EquipmentItem, size: String?) {
        val availableSizes = item.availableSizes
        if (!availableSizes.isNullOrEmpty()) {
            if (size.isNullOrBlank()) {
                throw BadRequestException("Tamanho obrigatório para: ${item.name}")
            }
            if (size !in availableSizes) {
                throw BadRequestException("Tamanho inválido '$size' para: ${item.name}")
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
