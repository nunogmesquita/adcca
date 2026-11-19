package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestHeader
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.AthleteEquipmentResponse
import pt.adcca.controller.dto.AthleteKitResponse
import pt.adcca.controller.dto.CreateEquipmentOrderRequest
import pt.adcca.controller.dto.EquipmentItemResponse
import pt.adcca.controller.dto.EquipmentOrderResponse
import pt.adcca.controller.dto.OrderItemDto
import pt.adcca.controller.dto.OrderItemResponseDto
import pt.adcca.controller.dto.OrderKitDto
import pt.adcca.controller.dto.OrderKitResponse
import pt.adcca.controller.dto.toRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.EquipmentItem
import pt.adcca.model.EquipmentOrder
import pt.adcca.service.EquipmentOrderService
import pt.adcca.service.EquipmentService
import pt.adcca.service.ParentEnrollmentGuard
import pt.adcca.service.ParentVerificationTokenService

@RestController
@RequestMapping("/api/v1/equipment")
class PublicEquipmentController(
    private val equipmentService: EquipmentService,
    private val equipmentOrderService: EquipmentOrderService,
    private val parentEnrollmentGuard: ParentEnrollmentGuard,
) {

    @GetMapping("/items")
    fun getItemsForAthlete(@RequestParam athleteId: UUID): AthleteEquipmentResponse {
        val result = equipmentService.findItemsForAthlete(athleteId)
        return AthleteEquipmentResponse(
            kits = result.kits.map { kit ->
                AthleteKitResponse(
                    kit.name,
                    kit.price,
                    kit.items.map { it.toResponse() },
                    kit.itemQuantities.mapKeys { it.key.toString() },
                )
            },
            extras = result.extras.map { it.toResponse() },
        )
    }

    /**
     * Public, email-OTP-gated equipment order submission for parents.
     *
     * The parent must first verify their email via the OTP endpoints and pass the resulting token in
     * the X-Parent-Verification header. The order always targets one of the parent's own athletes;
     * ownership is enforced server-side, so the client's athlete selection is never trusted.
     */
    @PostMapping("/orders")
    @ResponseStatus(HttpStatus.CREATED)
    fun createOrder(
        @RequestHeader(ParentVerificationTokenService.HEADER, required = false) token: String?,
        @Valid @RequestBody request: CreateEquipmentOrderRequest,
    ): EquipmentOrderResponse {
        val rawAthleteId = request.athleteId?.trim()
        if (rawAthleteId.isNullOrEmpty()) {
            throw BadRequestException(Messages.EQUIPMENT_RECIPIENT_REQUIRED)
        }
        val athleteId = UUID.fromString(rawAthleteId)
        parentEnrollmentGuard.requireAthleteOwnership(token, athleteId)
        val order = equipmentOrderService.createOrder(
            athleteId = athleteId,
            coachId = null,
            recipientName = null,
            kits = request.kits.orEmpty().map(OrderKitDto::toRequest),
            items = request.items.orEmpty().map(OrderItemDto::toRequest),
        )
        return order.toOrderResponse()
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
    )
}

private fun EquipmentOrder.toOrderResponse() = EquipmentOrderResponse(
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
            null,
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
