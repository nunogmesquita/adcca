package pt.adcca.controller

import jakarta.validation.Valid
import java.time.Clock
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.PlaceShopOrderRequest
import pt.adcca.controller.dto.PlacedShopOrderResponse
import pt.adcca.controller.dto.PublicShopOrderLineResponse
import pt.adcca.controller.dto.PublicShopOrderResponse
import pt.adcca.controller.dto.ShopArticleResponse
import pt.adcca.controller.dto.ShopSizeResponse
import pt.adcca.model.EquipmentItem
import pt.adcca.model.ShopOrder
import pt.adcca.service.EquipmentService
import pt.adcca.service.NewShopOrder
import pt.adcca.service.ShopArticles
import pt.adcca.service.ShopCartLine
import pt.adcca.service.ShopOrderService

/** The public Loja: no account, no sign-in. */
@RestController
@RequestMapping("/api/v1/shop")
class ShopController(
    private val articles: ShopArticles,
    private val orders: ShopOrderService,
    private val equipment: EquipmentService,
    private val clock: Clock,
) {

    @GetMapping("/articles")
    fun listArticles(): List<ShopArticleResponse> = articles.listPublic().map { it.toPublicResponse() }

    @GetMapping("/articles/{id}")
    fun getArticle(@PathVariable id: UUID): ShopArticleResponse = articles.getPublic(id).toPublicResponse()

    @PostMapping("/orders")
    @ResponseStatus(HttpStatus.CREATED)
    fun placeOrder(@Valid @RequestBody request: PlaceShopOrderRequest): PlacedShopOrderResponse {
        val order = orders.place(
            NewShopOrder(
                clientRequestId = request.clientRequestId,
                name = request.name,
                email = request.email,
                phone = request.phone,
                lines = request.lines.map { ShopCartLine(it.itemId, it.size, it.quantity) },
                expectedTotal = request.expectedTotal,
            ),
        )
        return PlacedShopOrderResponse(order.accessToken, order.orderNumber)
    }

    @GetMapping("/orders/{token}")
    fun getOrder(@PathVariable token: String): PublicShopOrderResponse = orders.findByToken(token).toPublicResponse()

    private fun EquipmentItem.toPublicResponse() = ShopArticleResponse(
        id = id!!,
        name = name,
        description = description,
        price = price,
        imageUrl = equipment.imageUrlOf(this),
        sizes = availableSizes.orEmpty().map { ShopSizeResponse(it, soldOut = !ShopArticles.isOnSale(this, it)) },
        soldOut = ShopArticles.isSoldOut(this),
    )

    private fun ShopOrder.toPublicResponse(): PublicShopOrderResponse {
        val images = equipment.findByIds(items.map { UUID.fromString(it.itemId) }.distinct())
            .associate { it.id.toString() to equipment.imageUrlOf(it) }
        return PublicShopOrderResponse(
            orderNumber = orderNumber,
            status = status,
            paymentStatus = paymentStatus,
            lapsed = hasLapsed(clock.instant()),
            payableUntil = expiresAt,
            createdAt = createdAt,
            paidAt = paidAt,
            pickupEmailSentAt = pickupEmailSentAt,
            emailHint = buyerEmail?.let(::hintOf),
            total = totalAmount,
            lines = items.map {
                PublicShopOrderLineResponse(
                    name = it.name,
                    size = it.size,
                    quantity = it.quantity,
                    price = it.price,
                    delivered = it.delivered,
                    imageUrl = images[it.itemId],
                )
            },
        )
    }

    /** "a***@exemplo.pt": enough for the buyer to spot a typing mistake, not to learn the address. */
    private fun hintOf(email: String): String = "${email.first()}***@${email.substringAfter('@')}"
}
