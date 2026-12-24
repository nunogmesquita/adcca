package pt.adcca.controller.dto

import jakarta.validation.Valid
import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.Email
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotEmpty
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Size
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import pt.adcca.error.Messages
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.ShopPaymentStatus
import pt.adcca.model.ShopRefundSource

/** A Loja order as the admin sees it. The buyer's fields are null once erased. */
data class ShopOrderResponse(
    val id: UUID,
    val orderNumber: String,
    val buyerName: String?,
    val buyerEmail: String?,
    val buyerPhone: String?,
    val items: List<ShopOrderLineResponse>,
    val totalAmount: BigDecimal,
    val status: EquipmentOrderStatus,
    val paymentStatus: ShopPaymentStatus,
    /** Unpaid and past its last day: it can no longer be paid. */
    val lapsed: Boolean,
    val expiresAt: Instant,
    val paidAt: Instant?,
    val pickupEmailSentAt: Instant?,
    val erased: Boolean,
    val createdAt: Instant?,
)

data class ShopOrderLineResponse(
    val itemId: String,
    val name: String,
    val size: String?,
    val quantity: Int,
    val price: BigDecimal,
    val delivered: Boolean,
    val deliveredOn: LocalDate?,
    val imageUrl: String?,
    /** The sizes the admin can change this line to; empty when it has none or the article is gone. */
    val availableSizes: List<String>,
)

/** One order with everything its page shows. */
data class ShopOrderDetailResponse(
    val order: ShopOrderResponse,
    val refunds: List<ShopRefundResponse>,
    val payments: List<PaymentInstrumentResponse>,
    /** How much of the payment a return can still give back. */
    val refundable: BigDecimal,
)

data class ShopRefundResponse(
    val id: UUID,
    val source: ShopRefundSource,
    val amount: BigDecimal,
    val reason: String,
    val createdAt: Instant?,
    val refundedAt: Instant?,
)

data class UpdateShopOrderStatusRequest(val status: EquipmentOrderStatus)

data class BulkUpdateShopOrdersRequest(
    @field:NotEmpty(message = Messages.EQUIPMENT_ORDERS_REQUIRED)
    val ids: List<UUID>,
    val status: EquipmentOrderStatus,
)

data class BulkShopPickupEmailRequest(
    @field:NotEmpty(message = Messages.EQUIPMENT_ORDERS_REQUIRED)
    val ids: List<UUID>,
)

data class ChangeShopLineSizeRequest(
    @field:NotBlank(message = Messages.EQUIPMENT_SIZE_CHOICE_REQUIRED)
    val size: String,
)

data class UpdateShopContactRequest(
    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    val name: String,

    @field:NotBlank(message = Messages.SHOP_EMAIL_REQUIRED)
    @field:Email(message = Messages.CONTACT_EMAIL_INVALID)
    @field:Size(max = 255)
    val email: String,

    @field:Pattern(regexp = PT_MOBILE, message = Messages.SHOP_PHONE_INVALID)
    val phone: String,
)

data class RecordShopReturnRequest(
    @field:DecimalMin(value = "0.01", message = Messages.PRICE_POSITIVE)
    val amount: BigDecimal,

    @field:NotBlank(message = Messages.SHOP_REFUND_REASON)
    @field:Size(max = 500)
    val reason: String,
)

/** A purchase in the public Loja: articles by id, never prices. */
data class PlaceShopOrderRequest(
    val clientRequestId: UUID,

    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    val name: String,

    @field:NotBlank(message = Messages.SHOP_EMAIL_REQUIRED)
    @field:Email(message = Messages.CONTACT_EMAIL_INVALID)
    @field:Size(max = 255)
    val email: String,

    @field:Pattern(regexp = PT_MOBILE, message = Messages.SHOP_PHONE_INVALID)
    val phone: String,

    @field:NotEmpty(message = Messages.EQUIPMENT_SELECT_MINIMUM_QUANTITY)
    @field:Size(max = 50)
    val lines: List<@Valid ShopCartLineRequest>,

    /** The total the buyer saw; the order is refused when it is no longer right. */
    val expectedTotal: BigDecimal,
)

data class ShopCartLineRequest(
    val itemId: UUID,
    val size: String? = null,
    @field:Min(value = 1, message = Messages.EQUIPMENT_QUANTITY_MIN)
    val quantity: Int,
)

/** An article as the public sees it. */
data class ShopArticleResponse(
    val id: UUID,
    val name: String,
    val description: String?,
    val price: BigDecimal,
    val imageUrl: String?,
    val sizes: List<ShopSizeResponse>,
    val soldOut: Boolean,
)

data class ShopSizeResponse(val size: String, val soldOut: Boolean)

/** Where to send the buyer to pay. */
data class PlacedShopOrderResponse(val token: String, val orderNumber: String)

/** The buyer's own page of the order: whoever has the link sees it, so contacts are shown in part only. */
data class PublicShopOrderResponse(
    val orderNumber: String,
    val status: EquipmentOrderStatus,
    val paymentStatus: ShopPaymentStatus,
    val lapsed: Boolean,
    val payableUntil: Instant,
    val createdAt: Instant?,
    val paidAt: Instant?,
    val pickupEmailSentAt: Instant?,
    val emailHint: String?,
    val total: BigDecimal,
    val lines: List<PublicShopOrderLineResponse>,
)

data class PublicShopOrderLineResponse(
    val name: String,
    val size: String?,
    val quantity: Int,
    val price: BigDecimal,
    val delivered: Boolean,
    val imageUrl: String?,
)

const val PT_MOBILE = "^9\\d{8}$"
