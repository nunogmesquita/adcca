package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
import pt.adcca.model.EnrollmentStatus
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

        val activeEnrollments = enrollmentRepository.findByAthleteId(athleteId)
            .filter { it.status == EnrollmentStatus.ACTIVE }
        if (activeEnrollments.isEmpty()) {
            throw BadRequestException("Atleta não tem inscrições ativas na ADCCA")
        }

        if (items.isEmpty()) {
            throw BadRequestException("Deve selecionar pelo menos um artigo")
        }

        val orderItems = items.map { req ->
            val item = equipmentItemRepository.findById(UUID.fromString(req.itemId))
                .orElseThrow { NotFoundException("Artigo não encontrado: ${req.itemId}") }
            if (req.quantity < 1) {
                throw BadRequestException("Quantidade deve ser pelo menos 1")
            }
            OrderItem(
                itemId = item.id.toString(),
                name = item.name,
                quantity = req.quantity,
                price = item.price,
            )
        }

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
        return equipmentOrderRepository.save(order)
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

    private fun calculateBillingMonth(): String {
        val nextMonth = LocalDate.now().plusMonths(1)
        return nextMonth.format(DateTimeFormatter.ofPattern("yyyy-MM"))
    }
}

data class OrderItemRequest(
    val itemId: String,
    val quantity: Int = 1,
)
