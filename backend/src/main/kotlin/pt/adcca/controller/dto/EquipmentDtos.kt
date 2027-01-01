package pt.adcca.controller.dto

import com.fasterxml.jackson.annotation.JsonProperty
import jakarta.validation.Valid
import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotEmpty
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
import pt.adcca.error.Messages
import pt.adcca.model.EquipmentItem
import pt.adcca.model.EquipmentOrder
import pt.adcca.service.EquipmentOrderLineBuilder
import pt.adcca.model.Activity
import pt.adcca.model.EquipmentKitGroup
import pt.adcca.service.OrderItemRequest
import pt.adcca.service.OrderKitRequest

data class EquipmentItemResponse(
    val id: String,
    val name: String,
    val category: String,
    val sport: String?,
    val level: String?,
    val price: BigDecimal,
    val sortOrder: Int,
    val imageUrl: String?,
    val imageDocumentId: String?,
    val availableSizes: List<String>?,
    val active: Boolean,
    /** The article's part in the public Loja; only the admin's list fills it. */
    val shop: ShopArticleSettingsResponse? = null,
)

data class ShopArticleSettingsResponse(
    val inShop: Boolean,
    val description: String?,
    val soldOut: Boolean,
    val soldOutSizes: List<String>,
)

/** What the admin sets on an article for the Loja. */
data class ShopArticleSettingsRequest(
    val inShop: Boolean,
    @field:Size(max = 500, message = Messages.SHOP_ARTICLE_DESCRIPTION_LONG)
    val description: String? = null,
    val soldOut: Boolean = false,
    val soldOutSizes: List<String>? = null,
)

data class CreateEquipmentOrderRequest(
    val athleteId: String? = null,
    val coachId: String? = null,

    @field:Size(max = 255)
    val recipientName: String? = null,

    /** Whole kits bought, each with the size chosen for its sized items. */
    @field:Size(max = MAX_ORDER_LINES)
    val kits: List<@Valid OrderKitDto>? = null,

    /** Items bought on their own. */
    @field:Size(max = MAX_ORDER_LINES)
    val items: List<@Valid OrderItemDto>? = null,
)

/** Far more lines than an order has; it only keeps a request from growing without end. */
private const val MAX_ORDER_LINES = 100

data class OrderKitDto(
    @field:NotBlank(message = Messages.EQUIPMENT_KIT_NAME_REQUIRED)
    val kitName: String,

    /** How many of the kit; one when left out. */
    @field:Min(value = 1, message = Messages.EQUIPMENT_QUANTITY_MIN)
    @field:Max(value = EquipmentOrderLineBuilder.MAX_QUANTITY.toLong(), message = Messages.EQUIPMENT_QUANTITY_MAX)
    val quantity: Int? = null,

    @field:Size(max = MAX_ORDER_LINES)
    val sizes: Map<String, String?>? = null,
)

data class OrderItemDto(
    @field:NotBlank(message = Messages.EQUIPMENT_ITEM_ID_REQUIRED)
    val itemId: String,

    @field:Min(value = 1, message = Messages.EQUIPMENT_QUANTITY_MIN)
    @field:Max(value = EquipmentOrderLineBuilder.MAX_QUANTITY.toLong(), message = Messages.EQUIPMENT_QUANTITY_MAX)
    val quantity: Int = 1,

    val size: String? = null,
)

data class EquipmentOrderResponse(
    val id: String,
    val athleteId: String?,
    val athleteName: String?,
    val parentId: String?,
    val parentName: String?,
    val coachId: String?,
    val coachName: String?,
    val recipientName: String?,
    val items: List<OrderItemResponseDto>,
    val totalAmount: BigDecimal,
    val billingMonth: String,
    val status: String,
    val paymentStatus: String?,
    val overrideAmount: BigDecimal?,
    val overrideReason: String?,
    val createdAt: String?,
    val pickupEmailSentAt: String? = null,
    val kits: List<OrderKitResponse> = emptyList(),
)

/** [quantity] complete kits of [group], each charged [price] instead of the sum of its items. */
data class OrderKitResponse(
    val group: String,
    val quantity: Int,
    val price: BigDecimal,
)

data class OrderItemResponseDto(
    val itemId: String,
    val name: String,
    val quantity: Int,
    val price: BigDecimal,
    val size: String?,
    @get:JsonProperty("isKitItem")
    val isKitItem: Boolean = false,
    val kitGroup: String? = null,
    val imageUrl: String? = null,
    val delivered: Boolean = false,
    val deliveredOn: LocalDate? = null,
)

/** Ticks ([delivered] = true) or unticks the order lines at [lineIndexes] as handed over. */
data class SetOrderLinesDeliveredRequest(
    @field:NotEmpty(message = Messages.EQUIPMENT_DELIVERY_LINE_INVALID)
    val lineIndexes: List<Int>,
    val delivered: Boolean,
)

/** The lines a single-order pickup email lists; null means every line still to hand over. */
data class PickupEmailRequest(val lineIndexes: List<Int>? = null)

data class UpdateEquipmentOrderStatusRequest(
    @field:NotBlank(message = Messages.EQUIPMENT_STATUS_REQUIRED)
    val status: String,
)

data class BulkUpdateEquipmentOrdersRequest(
    @field:NotEmpty(message = Messages.EQUIPMENT_ORDERS_REQUIRED)
    val ids: List<String>,

    @field:NotBlank(message = Messages.EQUIPMENT_STATUS_REQUIRED)
    val status: String,
)

data class OverrideEquipmentOrderAmountRequest(
    @field:DecimalMin(value = "0", message = Messages.VALUE_NOT_NEGATIVE)
    val amount: BigDecimal?,
    @field:Size(max = 255)
    val reason: String? = null,
)

data class BulkPickupEmailRequest(
    @field:NotEmpty(message = Messages.EQUIPMENT_ORDERS_REQUIRED)
    val ids: List<String>,
)

/** Summary of a (single or bulk) pickup-email dispatch. */
data class PickupEmailResultResponse(
    val sent: Int,
    val skipped: Int,
    val failed: Int,
)

data class UpdateEquipmentOrderItemsRequest(
    val kits: List<OrderKitDto>? = null,
    val items: List<OrderItemDto>? = null,
)

/** What an athlete can order: the kits of their activities, and the items sold on their own. */
data class AthleteEquipmentResponse(
    val kits: List<AthleteKitResponse>,
    val extras: List<EquipmentItemResponse>,
)

data class AthleteKitResponse(
    val name: String,
    val price: BigDecimal,
    val items: List<EquipmentItemResponse>,
    /** How many of an item one kit holds, by item id; an item not listed counts once. */
    val itemQuantities: Map<String, Int> = emptyMap(),
)

data class KitGroupResponse(
    val name: String,
    val price: BigDecimal,
    val itemIds: List<String>,
    /** How many of an item one kit holds, by item id; an item not listed counts once. */
    val itemQuantities: Map<String, Int>,
    /** The sum of the active items' prices, each times its count: what buying them one by one would cost. */
    val itemsTotal: BigDecimal,
    /** The active season's activities that sell this kit. */
    val activities: List<KitActivityRef>,
)

data class KitActivityRef(val id: String, val label: String)

// --- Item CRUD ---

data class CreateEquipmentItemRequest(
    @field:NotBlank(message = Messages.NAME_REQUIRED)
    val name: String,

    @field:NotBlank(message = "Categoria é obrigatória")
    val category: String = "Extra",

    val sport: String? = null,
    val level: String? = null,

    @field:NotNull(message = Messages.PRICE_REQUIRED)
    @field:DecimalMin(value = "0.00", inclusive = true, message = Messages.PRICE_POSITIVE)
    val price: BigDecimal,

    val availableSizes: List<String>? = null,
    val sortOrder: Int? = null,
)

data class UpdateEquipmentItemRequest(
    val name: String? = null,
    val category: String? = null,
    val sport: String? = null,
    val level: String? = null,
    val price: BigDecimal? = null,
    val availableSizes: List<String>? = null,
    val sortOrder: Int? = null,
    /** An uploaded EQUIPMENT_IMAGE document of this item; null leaves the image unchanged. */
    val imageDocumentId: UUID? = null,
    val removeImage: Boolean? = null,
)

// --- Kit Group CRUD ---

data class CreateKitGroupRequest(
    @field:NotBlank(message = Messages.NAME_REQUIRED)
    val name: String,

    @field:NotNull(message = Messages.PRICE_REQUIRED)
    @field:DecimalMin(value = "0.00", inclusive = true, message = Messages.PRICE_POSITIVE)
    val price: BigDecimal,

    @field:NotEmpty(message = Messages.EQUIPMENT_ITEMS_REQUIRED)
    val itemIds: List<String>,

    /** How many of an item the kit holds, by item id; an item not listed counts once. */
    val itemQuantities: Map<String, Int>? = null,
)

data class UpdateKitGroupRequest(
    /** A new name renames the kit; omitted or unchanged keeps it. */
    @field:Size(max = 100)
    val name: String? = null,
    val price: BigDecimal? = null,
    val itemIds: List<String>? = null,
    /** Replaces the counts when given; omitted keeps them for the items that stay. */
    val itemQuantities: Map<String, Int>? = null,
)

fun OrderItemDto.toRequest() = OrderItemRequest(itemId = itemId, quantity = quantity, size = size)

fun OrderKitDto.toRequest() = OrderKitRequest(kitName = kitName, quantity = quantity ?: 1, sizes = sizes.orEmpty())

/** The kit as the admin sees it; [activities] are the active season's ones that sell it. */
fun EquipmentKitGroup.toResponse(activities: List<Activity>) = KitGroupResponse(
    name = name,
    price = price,
    itemIds = items.map { it.id.toString() },
    itemQuantities = itemQuantities.mapKeys { it.key.toString() },
    itemsTotal = activeItemsTotal(),
    activities = activities.map { KitActivityRef(it.id.toString(), "${it.sport} ${it.level}") },
)

/** [imageUrl] is the link to its photo. */
fun EquipmentItem.toResponse(imageUrl: String?) = EquipmentItemResponse(
    id = id.toString(),
    name = name,
    category = category,
    sport = sport,
    level = level,
    price = price,
    sortOrder = sortOrder,
    imageUrl = imageUrl,
    imageDocumentId = imageDocumentId?.toString(),
    availableSizes = availableSizes,
    active = active,
)

/** [imageUrls] are the links to the articles' photos, by article id. */
fun EquipmentOrder.toResponse(imageUrls: Map<String, String?> = emptyMap()) = EquipmentOrderResponse(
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
            imageUrls[it.itemId],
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
