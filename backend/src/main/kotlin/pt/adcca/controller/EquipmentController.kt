package pt.adcca.controller

import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.CreateEquipmentOrderRequest
import pt.adcca.controller.dto.EquipmentItemResponse
import pt.adcca.controller.dto.EquipmentOrderResponse
import pt.adcca.controller.dto.OrderItemResponseDto
import pt.adcca.controller.dto.UpdateEquipmentOrderStatusRequest
import pt.adcca.controller.dto.UpdateEquipmentPriceRequest
import pt.adcca.model.EquipmentItem
import pt.adcca.model.EquipmentOrder
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.InvoiceStatus
import pt.adcca.repository.InvoiceLineItemRepository
import pt.adcca.service.EquipmentOrderService
import pt.adcca.service.EquipmentService
import pt.adcca.service.OrderItemRequest
import java.util.UUID

@RestController
@RequestMapping("/api/v1/admin/equipment")
@Transactional(readOnly = true)
class EquipmentController(
    private val equipmentService: EquipmentService,
    private val equipmentOrderService: EquipmentOrderService,
    private val invoiceLineItemRepository: InvoiceLineItemRepository,
) {

    // --- Catalog ---

    @GetMapping("/items")
    fun listItems(
        @RequestParam(required = false) sport: String?,
        @RequestParam(required = false) level: String?,
    ): List<EquipmentItemResponse> {
        val items = if (sport != null && level != null) {
            equipmentService.findBySportAndLevel(sport, level)
        } else {
            equipmentService.listAll()
        }
        return items.map { it.toResponse() }
    }

    @PutMapping("/items/{id}/price")
    @Transactional
    fun updatePrice(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateEquipmentPriceRequest,
    ): EquipmentItemResponse {
        return equipmentService.updatePrice(id, request.price).toResponse()
    }

    // --- Orders ---

    @PostMapping("/orders")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    fun createOrder(@Valid @RequestBody request: CreateEquipmentOrderRequest): EquipmentOrderResponse {
        val order = equipmentOrderService.createOrder(
            athleteId = UUID.fromString(request.athleteId),
            items = request.items.map { OrderItemRequest(itemId = it.itemId, quantity = it.quantity, size = it.size) },
        )
        return order.toResponse(derivePaymentStatus(order))
    }

    @GetMapping("/orders")
    fun listOrders(
        @RequestParam(required = false) athleteId: UUID?,
        @RequestParam(required = false) parentId: UUID?,
    ): List<EquipmentOrderResponse> {
        val orders = when {
            athleteId != null -> equipmentOrderService.listByAthlete(athleteId)
            parentId != null -> equipmentOrderService.listByParent(parentId)
            else -> equipmentOrderService.listAll()
        }
        return orders.map { it.toResponse(derivePaymentStatus(it)) }
    }

    @GetMapping("/orders/{id}")
    fun getOrder(@PathVariable id: UUID): EquipmentOrderResponse {
        val order = equipmentOrderService.findById(id)
        return order.toResponse(derivePaymentStatus(order))
    }

    @PutMapping("/orders/{id}/status")
    @Transactional
    fun updateOrderStatus(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateEquipmentOrderStatusRequest,
    ): EquipmentOrderResponse {
        val newStatus = try {
            EquipmentOrderStatus.valueOf(request.status)
        } catch (_: IllegalArgumentException) {
            throw pt.adcca.error.BadRequestException("Estado inválido: ${request.status}")
        }
        val order = equipmentOrderService.updateStatus(id, newStatus)
        return order.toResponse(derivePaymentStatus(order))
    }

    // --- Payment status derivation ---

    private fun derivePaymentStatus(order: EquipmentOrder): String {
        val orderId = order.id ?: return "NOT_INVOICED"
        val lineItems = invoiceLineItemRepository.findByEquipmentOrderId(orderId)
        if (lineItems.isEmpty()) return "NOT_INVOICED"

        val invoiceStatus = lineItems.first().invoice.status
        return when (invoiceStatus) {
            InvoiceStatus.PAID -> "PAID"
            InvoiceStatus.CANCELLED -> "NOT_INVOICED"
            else -> "INVOICED"
        }
    }
}

private fun EquipmentItem.toResponse() = EquipmentItemResponse(
    id = id.toString(),
    name = name,
    category = category,
    sport = sport,
    level = level,
    price = price,
    isKitItem = isKitItem,
    kitGroup = kitGroup,
    sortOrder = sortOrder,
    imageUrl = imageUrl,
    availableSizes = availableSizes,
)

private fun EquipmentOrder.toResponse(paymentStatus: String? = null) = EquipmentOrderResponse(
    id = id.toString(),
    athleteId = athlete.id.toString(),
    athleteName = athlete.name,
    parentId = parent.id.toString(),
    parentName = parent.name,
    items = items.map { OrderItemResponseDto(it.itemId, it.name, it.quantity, it.price, it.size) },
    totalAmount = totalAmount,
    billingMonth = billingMonth,
    status = status.name,
    paymentStatus = paymentStatus,
    createdAt = createdAt?.toString(),
)
