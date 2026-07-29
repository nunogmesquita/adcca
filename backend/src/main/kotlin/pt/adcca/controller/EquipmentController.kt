package pt.adcca.controller

import jakarta.validation.Valid
import org.springframework.http.HttpStatus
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
import pt.adcca.controller.dto.UpdateEquipmentPriceRequest
import pt.adcca.model.EquipmentItem
import pt.adcca.model.EquipmentOrder
import pt.adcca.service.EquipmentOrderService
import pt.adcca.service.EquipmentService
import pt.adcca.service.OrderItemRequest
import java.util.UUID

@RestController
@RequestMapping("/api/v1/admin/equipment")
class EquipmentController(
    private val equipmentService: EquipmentService,
    private val equipmentOrderService: EquipmentOrderService,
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
    fun updatePrice(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateEquipmentPriceRequest,
    ): EquipmentItemResponse {
        return equipmentService.updatePrice(id, request.price).toResponse()
    }

    // --- Orders ---

    @PostMapping("/orders")
    @ResponseStatus(HttpStatus.CREATED)
    fun createOrder(@Valid @RequestBody request: CreateEquipmentOrderRequest): EquipmentOrderResponse {
        val order = equipmentOrderService.createOrder(
            athleteId = UUID.fromString(request.athleteId),
            items = request.items.map { OrderItemRequest(itemId = it.itemId, quantity = it.quantity) },
        )
        return order.toResponse()
    }

    @GetMapping("/orders")
    fun listOrders(
        @RequestParam(required = false) athleteId: UUID?,
        @RequestParam(required = false) parentId: UUID?,
    ): List<EquipmentOrderResponse> {
        val orders = when {
            athleteId != null -> equipmentOrderService.listByAthlete(athleteId)
            parentId != null -> equipmentOrderService.listByParent(parentId)
            else -> emptyList()
        }
        return orders.map { it.toResponse() }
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
)

private fun EquipmentOrder.toResponse() = EquipmentOrderResponse(
    id = id.toString(),
    athleteId = athlete.id.toString(),
    athleteName = athlete.name,
    parentId = parent.id.toString(),
    items = items.map { OrderItemResponseDto(it.itemId, it.name, it.quantity, it.price) },
    totalAmount = totalAmount,
    billingMonth = billingMonth,
    status = status.name,
    createdAt = createdAt?.toString(),
)
