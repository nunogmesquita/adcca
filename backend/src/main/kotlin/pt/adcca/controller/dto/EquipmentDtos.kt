package pt.adcca.controller.dto

import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotEmpty
import jakarta.validation.constraints.NotNull
import java.math.BigDecimal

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
    val availableSizes: List<String>?,
)

data class UpdateEquipmentPriceRequest(
    @field:NotNull(message = "Preço é obrigatório")
    @field:DecimalMin(value = "0.01", message = "Preço deve ser positivo")
    val price: BigDecimal,
)

data class CreateEquipmentOrderRequest(
    val athleteId: String? = null,
    val coachId: String? = null,
    val recipientName: String? = null,

    @field:NotEmpty(message = "Deve selecionar pelo menos um artigo")
    val items: List<OrderItemDto>,
)

data class OrderItemDto(
    @field:NotBlank(message = "ID do artigo é obrigatório")
    val itemId: String,

    @field:Min(value = 1, message = "Quantidade mínima é 1")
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
)

data class OrderItemResponseDto(
    val itemId: String,
    val name: String,
    val quantity: Int,
    val price: BigDecimal,
    val size: String?,
    val isKitItem: Boolean = false,
    val kitGroup: String? = null,
)

data class UpdateEquipmentOrderStatusRequest(
    @field:NotBlank(message = "Estado é obrigatório")
    val status: String,
)

data class UpdateEquipmentOrderPaymentStatusRequest(
    @field:NotBlank(message = "Estado de pagamento é obrigatório")
    val paymentStatus: String,
)

data class BulkUpdateEquipmentOrdersRequest(
    @field:NotEmpty(message = "Deve selecionar pelo menos uma encomenda")
    val ids: List<String>,
    val status: String? = null,
    val paymentStatus: String? = null,
)

data class OverrideEquipmentOrderAmountRequest(
    val amount: BigDecimal?,
    val reason: String? = null,
)

data class UpdateEquipmentOrderItemsRequest(
    @field:NotEmpty(message = "Deve selecionar pelo menos um artigo")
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
)
