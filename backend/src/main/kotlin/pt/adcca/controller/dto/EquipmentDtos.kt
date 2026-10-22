package pt.adcca.controller.dto

import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotEmpty
import jakarta.validation.constraints.NotNull
import java.math.BigDecimal
import java.util.UUID
import pt.adcca.error.Messages

data class EquipmentItemResponse(
    val id: String,
    val name: String,
    val category: String,
    val sport: String?,
    val level: String?,
    val price: BigDecimal,
    val isKitItem: Boolean,
    val kitGroup: String?,
    val sortOrder: Int,
    val imageUrl: String?,
    val imageDocumentId: String?,
    val availableSizes: List<String>?,
    val active: Boolean,
)

data class UpdateEquipmentPriceRequest(
    @field:NotNull(message = Messages.PRICE_REQUIRED)
    @field:DecimalMin(value = "0.01", message = Messages.PRICE_POSITIVE)
    val price: BigDecimal,
)

data class CreateEquipmentOrderRequest(
    val athleteId: String? = null,
    val coachId: String? = null,
    val recipientName: String? = null,

    @field:NotEmpty(message = Messages.EQUIPMENT_ITEMS_REQUIRED)
    val items: List<OrderItemDto>,
)

data class OrderItemDto(
    @field:NotBlank(message = Messages.EQUIPMENT_ITEM_ID_REQUIRED)
    val itemId: String,

    @field:Min(value = 1, message = Messages.EQUIPMENT_QUANTITY_MIN)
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
    val isKitItem: Boolean = false,
    val kitGroup: String? = null,
    val imageUrl: String? = null,
)

data class UpdateEquipmentOrderStatusRequest(
    @field:NotBlank(message = Messages.EQUIPMENT_STATUS_REQUIRED)
    val status: String,
)

data class UpdateEquipmentOrderPaymentStatusRequest(
    @field:NotBlank(message = Messages.EQUIPMENT_PAYMENT_STATUS_REQUIRED)
    val paymentStatus: String,
)

data class BulkUpdateEquipmentOrdersRequest(
    @field:NotEmpty(message = Messages.EQUIPMENT_ORDERS_REQUIRED)
    val ids: List<String>,
    val status: String? = null,
    val paymentStatus: String? = null,
)

data class OverrideEquipmentOrderAmountRequest(
    val amount: BigDecimal?,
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
    @field:NotEmpty(message = Messages.EQUIPMENT_ITEMS_REQUIRED)
    val items: List<OrderItemDto>,
)

data class EquipmentItemsBySportResponse(
    val kits: Map<String, List<EquipmentItemResponse>>,
    val kitPrices: Map<String, BigDecimal>,
    val extras: List<EquipmentItemResponse>,
)

data class KitGroupResponse(
    val name: String,
    val price: BigDecimal,
    val sport: String?,
    val itemIds: List<String>,
)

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

    @field:NotBlank(message = Messages.SPORT_REQUIRED)
    val sport: String,

    @field:NotEmpty(message = Messages.EQUIPMENT_ITEMS_REQUIRED)
    val itemIds: List<String>,
)

data class UpdateKitGroupRequest(
    val price: BigDecimal? = null,
    val sport: String? = null,
    val itemIds: List<String>? = null,
)
