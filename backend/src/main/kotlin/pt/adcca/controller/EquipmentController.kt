package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.BulkPickupEmailRequest
import pt.adcca.controller.dto.BulkUpdateEquipmentOrdersRequest
import pt.adcca.controller.dto.CreateEquipmentItemRequest
import pt.adcca.controller.dto.CreateEquipmentOrderRequest
import pt.adcca.controller.dto.CreateKitGroupRequest
import pt.adcca.controller.dto.EquipmentItemResponse
import pt.adcca.controller.dto.EquipmentOrderResponse
import pt.adcca.controller.dto.KitGroupResponse
import pt.adcca.controller.dto.OrderItemResponseDto
import pt.adcca.controller.dto.OrderKitResponse
import pt.adcca.controller.dto.OverrideEquipmentOrderAmountRequest
import pt.adcca.controller.dto.PickupEmailResultResponse
import pt.adcca.controller.dto.UpdateEquipmentItemRequest
import pt.adcca.controller.dto.UpdateEquipmentOrderItemsRequest
import pt.adcca.controller.dto.UpdateEquipmentOrderPaymentStatusRequest
import pt.adcca.controller.dto.UpdateEquipmentOrderStatusRequest
import pt.adcca.controller.dto.UpdateEquipmentPriceRequest
import pt.adcca.controller.dto.UpdateKitGroupRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.EquipmentItem
import pt.adcca.model.EquipmentOrder
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.PaymentStatus
import pt.adcca.service.EquipmentOrderService
import pt.adcca.service.EquipmentService
import pt.adcca.service.OrderItemRequest
import pt.adcca.service.SeasonService

@RestController
@RequestMapping("/api/v1/admin/equipment")
@Transactional(readOnly = true)
@Suppress("TooManyFunctions")
@PreAuthorize("hasRole('ADMIN')")
class EquipmentController(
    private val equipmentService: EquipmentService,
    private val equipmentOrderService: EquipmentOrderService,
    private val seasonService: SeasonService,
) {

    private fun buildImageUrlMap(orders: List<EquipmentOrder>): Map<String, String?> {
        val allItemIds = orders.flatMap { it.items.map { item -> item.itemId } }.distinct()
        if (allItemIds.isEmpty()) return emptyMap()
        val uuids = allItemIds.mapNotNull { runCatching { UUID.fromString(it) }.getOrNull() }
        val items = equipmentService.findByIds(uuids)
        return items.associate { it.id.toString() to equipmentService.imageUrlOf(it) }
    }

    private fun EquipmentOrder.toResponseWithImages(): EquipmentOrderResponse {
        val imageMap = buildImageUrlMap(listOf(this))
        return this.toResponse(imageMap)
    }

    private fun List<EquipmentOrder>.toResponsesWithImages(): List<EquipmentOrderResponse> {
        val imageMap = buildImageUrlMap(this)
        return this.map { it.toResponse(imageMap) }
    }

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

    @GetMapping("/items/sizes")
    fun listAvailableSizes(): List<String> = EquipmentService.AVAILABLE_SIZES

    @PostMapping("/items")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    fun createItem(@Valid @RequestBody request: CreateEquipmentItemRequest): EquipmentItemResponse {
        return equipmentService.createItem(
            name = request.name,
            category = request.category,
            sport = request.sport,
            level = request.level,
            price = request.price,
            availableSizes = request.availableSizes,
            sortOrder = request.sortOrder,
        ).toResponse()
    }

    @PutMapping("/items/{id}")
    @Transactional
    fun updateItem(
        @PathVariable id: UUID,
        @RequestBody request: UpdateEquipmentItemRequest,
    ): EquipmentItemResponse {
        return equipmentService.updateItem(
            itemId = id,
            name = request.name,
            category = request.category,
            sport = request.sport,
            level = request.level,
            price = request.price,
            availableSizes = request.availableSizes,
            sortOrder = request.sortOrder,
            imageDocumentId = request.imageDocumentId,
            removeImage = request.removeImage == true,
        ).toResponse()
    }

    @DeleteMapping("/items/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    fun deleteItem(@PathVariable id: UUID) {
        equipmentService.deactivateItem(id)
    }

    // --- Kit Groups ---

    @GetMapping("/kit-groups")
    fun listKitGroups(): List<KitGroupResponse> {
        return equipmentService.listKitGroups().map { group ->
            val itemIds = equipmentService.findByKitGroup(group.name).map { it.id.toString() }
            KitGroupResponse(group.name, group.price, group.sport, itemIds)
        }
    }

    @PutMapping("/kit-groups/{name}/price")
    @Transactional
    fun updateKitGroupPrice(
        @PathVariable name: String,
        @Valid @RequestBody request: UpdateEquipmentPriceRequest,
    ): KitGroupResponse {
        val group = equipmentService.updateKitGroupPrice(name, request.price)
        val itemIds = equipmentService.findByKitGroup(group.name).map { it.id.toString() }
        return KitGroupResponse(group.name, group.price, group.sport, itemIds)
    }

    @PostMapping("/kit-groups")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    fun createKitGroup(@Valid @RequestBody request: CreateKitGroupRequest): KitGroupResponse {
        val group = equipmentService.createKitGroup(
            name = request.name,
            price = request.price,
            sport = request.sport,
            itemIds = request.itemIds.map { UUID.fromString(it) },
        )
        val itemIds = equipmentService.findByKitGroup(group.name).map { it.id.toString() }
        return KitGroupResponse(group.name, group.price, group.sport, itemIds)
    }

    @PutMapping("/kit-groups/{name}")
    @Transactional
    fun updateKitGroup(
        @PathVariable name: String,
        @RequestBody request: UpdateKitGroupRequest,
    ): KitGroupResponse {
        val group = equipmentService.updateKitGroup(
            name = name,
            price = request.price,
            sport = request.sport,
            itemIds = request.itemIds?.map { UUID.fromString(it) },
        )
        val itemIds = equipmentService.findByKitGroup(group.name).map { it.id.toString() }
        return KitGroupResponse(group.name, group.price, group.sport, itemIds)
    }

    @DeleteMapping("/kit-groups/{name}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    fun deleteKitGroup(@PathVariable name: String) {
        equipmentService.deleteKitGroup(name)
    }

    // --- Orders ---

    @PostMapping("/orders")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    fun createOrder(@Valid @RequestBody request: CreateEquipmentOrderRequest): EquipmentOrderResponse {
        val order = equipmentOrderService.createOrder(
            athleteId = request.athleteId?.let { UUID.fromString(it) },
            coachId = request.coachId?.let { UUID.fromString(it) },
            recipientName = request.recipientName,
            items = request.items.map { OrderItemRequest(itemId = it.itemId, quantity = it.quantity, size = it.size) },
        )
        return order.toResponseWithImages()
    }

    @GetMapping("/orders")
    fun listOrders(
        @RequestParam(required = false) athleteId: UUID?,
        @RequestParam(required = false) parentId: UUID?,
        @RequestParam(required = false) coachId: UUID?,
        @RequestParam(required = false) season: String?,
    ): List<EquipmentOrderResponse> {
        val orders = when {
            athleteId != null -> equipmentOrderService.listByAthlete(athleteId)
            parentId != null -> equipmentOrderService.listByParent(parentId)
            coachId != null -> equipmentOrderService.listByCoach(coachId)
            else -> equipmentOrderService.listBySeason(season ?: seasonService.getActiveSeason().name)
        }
        return orders.toResponsesWithImages()
    }

    @GetMapping("/orders/{id}")
    fun getOrder(@PathVariable id: UUID): EquipmentOrderResponse {
        val order = equipmentOrderService.findById(id)
        return order.toResponseWithImages()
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
            throw BadRequestException(Messages.EQUIPMENT_STATUS_INVALID.format(request.status))
        }
        val order = equipmentOrderService.updateStatus(id, newStatus)
        return order.toResponseWithImages()
    }

    @PutMapping("/orders/{id}/payment-status")
    @Transactional
    fun updateOrderPaymentStatus(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateEquipmentOrderPaymentStatusRequest,
    ): EquipmentOrderResponse {
        val newStatus = try {
            PaymentStatus.valueOf(request.paymentStatus)
        } catch (_: IllegalArgumentException) {
            throw BadRequestException(Messages.EQUIPMENT_PAYMENT_STATUS_INVALID.format(request.paymentStatus))
        }
        val order = equipmentOrderService.updatePaymentStatus(id, newStatus)
        return order.toResponseWithImages()
    }

    @PutMapping("/orders/bulk-update")
    @Transactional
    fun bulkUpdateOrders(
        @Valid @RequestBody request: BulkUpdateEquipmentOrdersRequest,
    ): List<EquipmentOrderResponse> {
        val ids = request.ids.map { UUID.fromString(it) }
        val status = request.status?.let {
            try {
                EquipmentOrderStatus.valueOf(it)
            } catch (_: IllegalArgumentException) {
                throw BadRequestException(Messages.EQUIPMENT_STATUS_INVALID.format(it))
            }
        }
        val paymentStatus = request.paymentStatus?.let {
            try {
                PaymentStatus.valueOf(it)
            } catch (_: IllegalArgumentException) {
                throw BadRequestException(Messages.EQUIPMENT_PAYMENT_STATUS_INVALID.format(it))
            }
        }
        val orders = equipmentOrderService.bulkUpdate(ids, status, paymentStatus)
        return orders.toResponsesWithImages()
    }

    @PostMapping("/orders/{id}/pickup-email")
    @Transactional
    fun sendPickupEmail(@PathVariable id: UUID): PickupEmailResultResponse {
        val result = equipmentOrderService.sendPickupEmails(listOf(id))
        return PickupEmailResultResponse(result.sent, result.skipped, result.failed)
    }

    @PostMapping("/orders/pickup-email")
    @Transactional
    fun sendPickupEmailsBulk(
        @Valid @RequestBody request: BulkPickupEmailRequest,
    ): PickupEmailResultResponse {
        val ids = request.ids.map { UUID.fromString(it) }
        val result = equipmentOrderService.sendPickupEmails(ids)
        return PickupEmailResultResponse(result.sent, result.skipped, result.failed)
    }

    @PutMapping("/orders/{id}/override")
    @Transactional
    fun overrideOrderAmount(
        @PathVariable id: UUID,
        @RequestBody request: OverrideEquipmentOrderAmountRequest,
    ): EquipmentOrderResponse {
        val order = equipmentOrderService.overrideAmount(id, request.amount, request.reason)
        return order.toResponseWithImages()
    }

    @PutMapping("/orders/{id}/items")
    @Transactional
    fun updateOrderItems(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateEquipmentOrderItemsRequest,
    ): EquipmentOrderResponse {
        val order = equipmentOrderService.updateItems(
            id,
            request.items.map { OrderItemRequest(itemId = it.itemId, quantity = it.quantity, size = it.size) },
        )
        return order.toResponseWithImages()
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
        imageUrl = equipmentService.imageUrlOf(this),
        imageDocumentId = imageDocumentId?.toString(),
        availableSizes = availableSizes,
        active = active,
    )
}

private fun EquipmentOrder.toResponse(
    imageUrlMap: Map<String, String?> = emptyMap(),
) = EquipmentOrderResponse(
    id = id.toString(),
    athleteId = athlete?.id?.toString(),
    athleteName = athlete?.name,
    parentId = parent?.id?.toString(),
    parentName = parent?.name,
    coachId = coach?.id?.toString(),
    coachName = coach?.name,
    recipientName = recipientName,
    items = items.map {
        OrderItemResponseDto(
            it.itemId,
            it.name,
            it.quantity,
            it.price,
            it.size,
            it.isKitItem,
            it.kitGroup,
            imageUrlMap[it.itemId],
        )
    },
    totalAmount = totalAmount,
    billingMonth = billingMonth,
    status = status.name,
    paymentStatus = paymentStatus.name,
    overrideAmount = overrideAmount,
    overrideReason = overrideReason,
    createdAt = createdAt?.toString(),
    pickupEmailSentAt = pickupEmailSentAt?.toString(),
    kits = kits.map { OrderKitResponse(it.group, it.quantity, it.price) },
)
