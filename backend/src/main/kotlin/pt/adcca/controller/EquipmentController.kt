package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.transaction.annotation.Propagation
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
import pt.adcca.controller.dto.BulkDeleteRequest
import pt.adcca.controller.dto.BulkDeleteResponse
import pt.adcca.controller.dto.BulkPickupEmailRequest
import pt.adcca.controller.dto.BulkUpdateEquipmentOrdersRequest
import pt.adcca.controller.dto.CreateEquipmentItemRequest
import pt.adcca.controller.dto.CreateEquipmentOrderRequest
import pt.adcca.controller.dto.CreateKitGroupRequest
import pt.adcca.controller.dto.EquipmentItemResponse
import pt.adcca.controller.dto.EquipmentOrderResponse
import pt.adcca.controller.dto.toRequest
import pt.adcca.controller.dto.toResponse
import pt.adcca.controller.dto.KitGroupResponse
import pt.adcca.controller.dto.OrderItemDto
import pt.adcca.controller.dto.OrderItemResponseDto
import pt.adcca.controller.dto.PickupEmailRequest
import pt.adcca.controller.dto.SetOrderLinesDeliveredRequest
import pt.adcca.controller.dto.ShopArticleSettingsRequest
import pt.adcca.controller.dto.ShopArticleSettingsResponse
import pt.adcca.controller.dto.OrderKitDto
import pt.adcca.controller.dto.OrderKitResponse
import pt.adcca.controller.dto.OverrideEquipmentOrderAmountRequest
import pt.adcca.controller.dto.PickupEmailResultResponse
import pt.adcca.controller.dto.UpdateEquipmentItemRequest
import pt.adcca.controller.dto.UpdateEquipmentOrderItemsRequest
import pt.adcca.controller.dto.UpdateEquipmentOrderStatusRequest
import pt.adcca.controller.dto.UpdateEquipmentPriceRequest
import pt.adcca.controller.dto.UpdateKitGroupRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.EquipmentItem
import pt.adcca.model.EquipmentKitGroup
import pt.adcca.model.EquipmentOrder
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.service.BulkDeleter
import pt.adcca.service.EquipmentOrderService
import pt.adcca.service.EquipmentService
import pt.adcca.service.SeasonService
import pt.adcca.service.ShopArticleSettings
import pt.adcca.service.ShopArticles

@RestController
@RequestMapping("/api/v1/admin/equipment")
@Transactional(readOnly = true)
@Suppress("TooManyFunctions")
@PreAuthorize("hasRole('ADMIN')")
class EquipmentController(
    private val equipmentService: EquipmentService,
    private val equipmentOrderService: EquipmentOrderService,
    private val seasonService: SeasonService,
    private val bulkDeleter: BulkDeleter,
    private val shopArticles: ShopArticles,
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

    /** Puts the article in the public Loja or takes it out, with what the Loja shows about it. */
    @PutMapping("/items/{id}/shop")
    @Transactional
    fun updateShopSettings(
        @PathVariable id: UUID,
        @Valid @RequestBody request: ShopArticleSettingsRequest,
    ): EquipmentItemResponse = shopArticles.update(
        id,
        ShopArticleSettings(request.inShop, request.description, request.soldOut, request.soldOutSizes.orEmpty()),
    ).toResponse()

    @DeleteMapping("/items/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    fun deleteItem(@PathVariable id: UUID) {
        equipmentService.deleteItem(id)
    }

    // --- Kit Groups ---

    @GetMapping("/kit-groups")
    fun listKitGroups(): List<KitGroupResponse> {
        val groups = equipmentService.listKitGroups()
        val activities = equipmentService.activitiesByKit(groups.map { it.name }, seasonService.findActiveSeasonName())
        return groups.map { it.toResponse(activities[it.name].orEmpty()) }
    }

    @PutMapping("/kit-groups/{name}/price")
    @Transactional
    fun updateKitGroupPrice(
        @PathVariable name: String,
        @Valid @RequestBody request: UpdateEquipmentPriceRequest,
    ): KitGroupResponse = equipmentService.updateKitGroupPrice(name, request.price).toResponseWithActivities()

    @PostMapping("/kit-groups")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    fun createKitGroup(@Valid @RequestBody request: CreateKitGroupRequest): KitGroupResponse =
        equipmentService.createKitGroup(
            name = request.name,
            price = request.price,
            itemIds = request.itemIds.map { UUID.fromString(it) },
            itemQuantities = request.itemQuantities.orEmpty().mapKeys { UUID.fromString(it.key) },
        ).toResponseWithActivities()

    @PutMapping("/kit-groups/{name}")
    @Transactional
    fun updateKitGroup(
        @PathVariable name: String,
        @Valid @RequestBody request: UpdateKitGroupRequest,
    ): KitGroupResponse = equipmentService.updateKitGroup(
        name = name,
        price = request.price,
        itemIds = request.itemIds?.map { UUID.fromString(it) },
        newName = request.name,
        itemQuantities = request.itemQuantities?.mapKeys { UUID.fromString(it.key) },
    ).toResponseWithActivities()

    @DeleteMapping("/kit-groups/{name}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    fun deleteKitGroup(@PathVariable name: String) {
        equipmentService.deleteKitGroup(name)
    }

    private fun EquipmentKitGroup.toResponseWithActivities(): KitGroupResponse =
        toResponse(equipmentService.activitiesByKit(listOf(name), seasonService.findActiveSeasonName())[name].orEmpty())

    // --- Orders ---

    @PostMapping("/orders")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    fun createOrder(@Valid @RequestBody request: CreateEquipmentOrderRequest): EquipmentOrderResponse {
        val order = equipmentOrderService.createOrder(
            athleteId = request.athleteId?.let { UUID.fromString(it) },
            coachId = request.coachId?.let { UUID.fromString(it) },
            recipientName = request.recipientName,
            kits = request.kits.orEmpty().map(OrderKitDto::toRequest),
            items = request.items.orEmpty().map(OrderItemDto::toRequest),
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

    @PutMapping("/orders/{id}/lines/delivered")
    @Transactional
    fun setOrderLinesDelivered(
        @PathVariable id: UUID,
        @Valid @RequestBody request: SetOrderLinesDeliveredRequest,
    ): EquipmentOrderResponse =
        equipmentOrderService.setLinesDelivered(id, request.lineIndexes, request.delivered).toResponseWithImages()

    @DeleteMapping("/orders/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    fun deleteOrder(@PathVariable id: UUID) {
        equipmentOrderService.deleteOrder(id)
    }

    /** Deletes each order in its own transaction; each parent gets one email for what it cancelled. */
    @PostMapping("/orders/bulk-delete")
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    fun bulkDeleteOrders(@Valid @RequestBody request: BulkDeleteRequest): BulkDeleteResponse =
        bulkDeleter.deleteAll(request.ids, equipmentOrderService::deleteOrder)

    @PutMapping("/orders/bulk-update")
    @Transactional
    fun bulkUpdateOrders(
        @Valid @RequestBody request: BulkUpdateEquipmentOrdersRequest,
    ): List<EquipmentOrderResponse> {
        val ids = request.ids.map { UUID.fromString(it) }
        val status = try {
            EquipmentOrderStatus.valueOf(request.status)
        } catch (_: IllegalArgumentException) {
            throw BadRequestException(Messages.EQUIPMENT_STATUS_INVALID.format(request.status))
        }
        val orders = equipmentOrderService.bulkUpdate(ids, status)
        return orders.toResponsesWithImages()
    }

    @PostMapping("/orders/{id}/pickup-email")
    @Transactional
    fun sendPickupEmail(
        @PathVariable id: UUID,
        @RequestBody(required = false) request: PickupEmailRequest?,
    ): PickupEmailResultResponse {
        val result = equipmentOrderService.sendPickupEmails(listOf(id), request?.lineIndexes)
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
            request.kits.orEmpty().map(OrderKitDto::toRequest),
            request.items.orEmpty().map(OrderItemDto::toRequest),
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
        sortOrder = sortOrder,
        imageUrl = equipmentService.imageUrlOf(this),
        imageDocumentId = imageDocumentId?.toString(),
        availableSizes = availableSizes,
        active = active,
        shop = ShopArticleSettingsResponse(inShop, description, shopSoldOut, shopSoldOutSizes),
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
            it.delivered,
            it.deliveredOn,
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
