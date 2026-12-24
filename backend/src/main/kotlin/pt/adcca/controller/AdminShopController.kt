package pt.adcca.controller

import jakarta.validation.Valid
import java.time.Clock
import java.util.UUID
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.BulkShopPickupEmailRequest
import pt.adcca.controller.dto.BulkUpdateShopOrdersRequest
import pt.adcca.controller.dto.ChangeShopLineSizeRequest
import pt.adcca.controller.dto.PickupEmailRequest
import pt.adcca.controller.dto.PickupEmailResultResponse
import pt.adcca.controller.dto.RecordShopReturnRequest
import pt.adcca.controller.dto.SetOrderLinesDeliveredRequest
import pt.adcca.controller.dto.ShopOrderDetailResponse
import pt.adcca.controller.dto.ShopOrderLineResponse
import pt.adcca.controller.dto.ShopOrderResponse
import pt.adcca.controller.dto.ShopRefundResponse
import pt.adcca.controller.dto.UpdateShopContactRequest
import pt.adcca.controller.dto.UpdateShopOrderStatusRequest
import pt.adcca.controller.dto.toResponse
import pt.adcca.model.EquipmentItem
import pt.adcca.model.ShopOrder
import pt.adcca.repository.IfthenpayTransactionRepository
import pt.adcca.service.AthleteEventService
import pt.adcca.service.EquipmentService
import pt.adcca.service.PickupEmailResult
import pt.adcca.service.ShopOrderAdminService
import pt.adcca.service.ShopRefundService

/** The Loja's orders, for the club to prepare, hand over, cancel and refund. */
@RestController
@RequestMapping("/api/v1/admin/shop")
@PreAuthorize("hasRole('ADMIN')")
@Transactional(readOnly = true)
@Suppress("TooManyFunctions") // One per action on an order
class AdminShopController(
    private val orders: ShopOrderAdminService,
    private val refunds: ShopRefundService,
    private val equipment: EquipmentService,
    private val transactionRepository: IfthenpayTransactionRepository,
    private val clock: Clock,
) {

    @GetMapping("/orders")
    fun list(): List<ShopOrderResponse> = responses(orders.list())

    @GetMapping("/orders/{id}")
    fun get(@PathVariable id: UUID): ShopOrderDetailResponse = detail(orders.get(id))

    @PutMapping("/orders/{id}/status")
    @Transactional
    fun updateStatus(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateShopOrderStatusRequest,
    ): ShopOrderDetailResponse = detail(orders.updateStatus(id, request.status))

    @PutMapping("/orders/bulk-status")
    @Transactional
    fun bulkUpdateStatus(@Valid @RequestBody request: BulkUpdateShopOrdersRequest): List<ShopOrderResponse> =
        responses(orders.bulkUpdateStatus(request.ids, request.status))

    @PutMapping("/orders/{id}/lines/delivered")
    @Transactional
    fun setLinesDelivered(
        @PathVariable id: UUID,
        @Valid @RequestBody request: SetOrderLinesDeliveredRequest,
    ): ShopOrderDetailResponse = detail(orders.setLinesDelivered(id, request.lineIndexes, request.delivered))

    @PutMapping("/orders/{id}/lines/{lineIndex}/size")
    @Transactional
    fun changeSize(
        @PathVariable id: UUID,
        @PathVariable lineIndex: Int,
        @Valid @RequestBody request: ChangeShopLineSizeRequest,
    ): ShopOrderDetailResponse = detail(orders.changeSize(id, lineIndex, request.size))

    @PutMapping("/orders/{id}/contact")
    @Transactional
    fun updateContact(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateShopContactRequest,
    ): ShopOrderDetailResponse = detail(orders.updateContact(id, request.name, request.email, request.phone))

    @PostMapping("/orders/{id}/returns")
    @Transactional
    fun recordReturn(
        @PathVariable id: UUID,
        @Valid @RequestBody request: RecordShopReturnRequest,
    ): ShopOrderDetailResponse = detail(orders.recordReturn(id, request.amount, request.reason))

    @PutMapping("/refunds/{id}/done")
    @Transactional
    fun markRefunded(@PathVariable id: UUID): ShopOrderDetailResponse =
        detail(refunds.markRefunded(id, AthleteEventService.currentActor()))

    @PostMapping("/orders/{id}/erase-personal-data")
    @Transactional
    fun erasePersonalData(@PathVariable id: UUID): ShopOrderDetailResponse = detail(orders.erasePersonalData(id))

    @PostMapping("/orders/{id}/pickup-email")
    @Transactional
    fun sendPickupEmail(
        @PathVariable id: UUID,
        @RequestBody(required = false) request: PickupEmailRequest?,
    ): PickupEmailResultResponse = orders.sendPickupEmails(listOf(id), request?.lineIndexes).toResponse()

    @PostMapping("/orders/pickup-email")
    @Transactional
    fun sendPickupEmails(@Valid @RequestBody request: BulkShopPickupEmailRequest): PickupEmailResultResponse =
        orders.sendPickupEmails(request.ids).toResponse()

    private fun PickupEmailResult.toResponse() = PickupEmailResultResponse(sent, skipped, failed)

    private fun detail(order: ShopOrder) = ShopOrderDetailResponse(
        order = responses(listOf(order)).single(),
        refunds = refunds.ofOrder(order.id!!).map {
            ShopRefundResponse(it.id!!, it.source, it.amount, it.reason, it.createdAt, it.refundedAt)
        },
        payments = transactionRepository.findAllByShopOrderId(order.id!!)
            .sortedByDescending { it.createdAt }
            .map { it.toResponse() },
        refundable = refunds.refundable(order),
    )

    private fun responses(orders: List<ShopOrder>): List<ShopOrderResponse> {
        val ids = orders.flatMap { order -> order.items.map { UUID.fromString(it.itemId) } }.distinct()
        val articles = equipment.findByIds(ids).associateBy { it.id.toString() }
        val images = articles.mapValues { (_, item) -> equipment.imageUrlOf(item) }
        return orders.map { it.toResponse(articles, images) }
    }

    private fun ShopOrder.toResponse(articles: Map<String, EquipmentItem>, images: Map<String, String?>) =
        ShopOrderResponse(
            id = id!!,
            orderNumber = orderNumber,
            buyerName = buyerName,
            buyerEmail = buyerEmail,
            buyerPhone = buyerPhone,
            items = items.map {
                ShopOrderLineResponse(
                    itemId = it.itemId,
                    name = it.name,
                    size = it.size,
                    quantity = it.quantity,
                    price = it.price,
                    delivered = it.delivered,
                    deliveredOn = it.deliveredOn,
                    imageUrl = images[it.itemId],
                    availableSizes = articles[it.itemId]?.availableSizes.orEmpty(),
                )
            },
            totalAmount = totalAmount,
            status = status,
            paymentStatus = paymentStatus,
            lapsed = hasLapsed(clock.instant()),
            expiresAt = expiresAt,
            paidAt = paidAt,
            pickupEmailSentAt = pickupEmailSentAt,
            erased = anonymizedAt != null,
            createdAt = createdAt,
        )
}
