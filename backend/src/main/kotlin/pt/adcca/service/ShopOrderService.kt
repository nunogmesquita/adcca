package pt.adcca.service

import java.math.BigDecimal
import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.error.TooManyRequestsException
import pt.adcca.model.EquipmentItem
import pt.adcca.model.OrderItem
import pt.adcca.model.PrivateToken
import pt.adcca.model.ShopOrder
import pt.adcca.repository.EquipmentItemRepository
import pt.adcca.repository.ShopOrderRepository

/** One line of the buyer's cart: what is wanted, never what it costs. */
data class ShopCartLine(val itemId: UUID, val size: String?, val quantity: Int)

data class NewShopOrder(
    val clientRequestId: UUID,
    val name: String,
    val email: String,
    val phone: String,
    val lines: List<ShopCartLine>,
    /** The total the buyer saw; a different one is refused, so nobody is charged a surprise. */
    val expectedTotal: BigDecimal,
)

/** Orders placed in the public Loja, by people without an account. */
@Service
class ShopOrderService(
    private val orderRepository: ShopOrderRepository,
    private val itemRepository: EquipmentItemRepository,
    private val clock: Clock,
) {

    /**
     * Records the order at the current prices, still to be paid. The same [NewShopOrder.clientRequestId]
     * returns the order it made before (a double click, or a reply that got lost).
     *
     * @throws ConflictException when an article is no longer on sale or the total changed
     */
    @Transactional
    fun place(request: NewShopOrder): ShopOrder {
        orderRepository.findByClientRequestId(request.clientRequestId)?.let { return it }

        val now = clock.instant()
        if (orderRepository.countOpenUnpaid(request.email.trim(), now) >= MAX_OPEN_UNPAID) {
            throw TooManyRequestsException(Messages.SHOP_TOO_MANY_UNPAID)
        }
        val lines = buildLines(request.lines)
        val total = lines.sumOf { it.price.multiply(BigDecimal(it.quantity)) }
        if (total.compareTo(request.expectedTotal) != 0) {
            throw ConflictException(Messages.SHOP_TOTAL_CHANGED.format(FeriasNotifier.money(total)), CART_CHANGED)
        }
        return orderRepository.saveAndFlush(
            ShopOrder(
                orderNumber = "L-%04d".format(orderRepository.nextNumber()),
                accessToken = PrivateToken.next(),
                clientRequestId = request.clientRequestId,
                buyerName = request.name.trim(),
                buyerEmail = request.email.trim(),
                buyerPhone = request.phone,
                items = lines,
                totalAmount = total,
                expiresAt = endOfDay(LocalDate.now(clock).plusDays(PAYABLE_DAYS)),
            ),
        )
    }

    @Transactional(readOnly = true)
    fun findByToken(token: String): ShopOrder =
        orderRepository.findByAccessToken(token) ?: throw NotFoundException(Messages.SHOP_ORDER_NOT_FOUND)

    private fun buildLines(cart: List<ShopCartLine>): List<OrderItem> {
        if (cart.isEmpty()) throw BadRequestException(Messages.EQUIPMENT_SELECT_MINIMUM_QUANTITY)
        cart.groupBy { it.itemId }.values.forEach { ofArticle ->
            if (ofArticle.any { it.quantity < 1 }) throw BadRequestException(Messages.EQUIPMENT_QUANTITY_MIN)
            if (ofArticle.sumOf { it.quantity.toLong() } > MAX_UNITS) {
                throw BadRequestException(Messages.SHOP_QUANTITY_MAX)
            }
        }
        val items = itemRepository.findAllById(cart.map { it.itemId }.toSet()).associateBy { it.id }
        return cart.groupBy { it.itemId to it.size }.map { (key, same) ->
            val (itemId, size) = key
            val item = items[itemId] ?: throw ConflictException(Messages.SHOP_ARTICLE_GONE, CART_CHANGED)
            requireOnSale(item, size)
            OrderItem(
                itemId = item.id.toString(),
                name = item.name,
                quantity = same.sumOf { it.quantity },
                price = item.price,
                size = size,
            )
        }
    }

    private fun requireOnSale(item: EquipmentItem, size: String?) {
        if (ShopArticles.isOnSale(item, size)) return
        if (size == null && !item.availableSizes.isNullOrEmpty()) {
            throw BadRequestException(Messages.EQUIPMENT_SIZE_REQUIRED.format(item.name))
        }
        val name = if (size == null) item.name else "${item.name} ($size)"
        throw ConflictException(Messages.SHOP_ARTICLE_UNAVAILABLE.format(name), CART_CHANGED)
    }

    private fun endOfDay(day: LocalDate): Instant = day.plusDays(1).atStartOfDay(clock.zone).toInstant()

    companion object {
        /** The problem code that tells the cart to load the articles again. */
        const val CART_CHANGED = "CART_CHANGED"

        /** Per article in one order, all sizes together. */
        const val MAX_UNITS = 10

        /** Days after ordering, up to midnight, in which an order can be paid. */
        const val PAYABLE_DAYS = 3L

        /** Orders one email can have waiting for payment, so nobody fills the list with them. */
        const val MAX_OPEN_UNPAID = 5
    }
}
