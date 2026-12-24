package pt.adcca.controller

import jakarta.validation.Valid
import java.time.Clock
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import pt.adcca.config.IfthenpayProperties
import pt.adcca.controller.dto.MbwayAttemptResponse
import pt.adcca.controller.dto.MbwayAttemptState
import pt.adcca.controller.dto.MultibancoResponse
import pt.adcca.controller.dto.PayByMbwayRequest
import pt.adcca.controller.dto.PayByMultibancoRequest
import pt.adcca.controller.dto.PaymentKind
import pt.adcca.controller.dto.PaymentLineResponse
import pt.adcca.controller.dto.PaymentPageResponse
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.PaymentMethod
import pt.adcca.model.TransactionStatus
import pt.adcca.service.MbwayPaymentService
import pt.adcca.service.PaymentPageService
import pt.adcca.service.PaymentState
import pt.adcca.service.PaymentTarget

/**
 * Our payment page, for invoices and Loja orders alike. No sign-in: the unguessable token in the
 * address is what gives access, and the answers name no one.
 */
@RestController
@RequestMapping("/api/v1/pay/{token}")
class PaymentPageController(
    private val page: PaymentPageService,
    private val mbway: MbwayPaymentService,
    private val properties: IfthenpayProperties,
    private val clock: Clock,
) {

    @GetMapping
    fun get(@PathVariable token: String): PaymentPageResponse = page.view(token, ::toResponse)

    @PostMapping("/mbway")
    fun payByMbway(
        @PathVariable token: String,
        @Valid @RequestBody request: PayByMbwayRequest,
    ): PaymentPageResponse {
        mbway.request(token, request.phone, request.amount)
        return get(token)
    }

    @PostMapping("/multibanco")
    fun payByMultibanco(
        @PathVariable token: String,
        @Valid @RequestBody request: PayByMultibancoRequest,
    ): PaymentPageResponse {
        page.issueMultibanco(token, request.amount)
        return get(token)
    }

    private fun toResponse(target: PaymentTarget, instruments: List<IfthenpayTransaction>): PaymentPageResponse {
        val now = clock.instant()
        val state = target.state(now)
        val open = state == PaymentState.OPEN
        val invoice = (target as? PaymentTarget.OfInvoice)?.invoice
        val order = (target as? PaymentTarget.OfShopOrder)?.order
        val edition = invoice?.feriasEditionName()
        return PaymentPageResponse(
            kind = when {
                order != null -> PaymentKind.SHOP
                edition != null -> PaymentKind.FERIAS
                else -> PaymentKind.INVOICE
            },
            subject = order?.orderNumber ?: edition ?: invoice!!.referenceMonth,
            amount = target.amount,
            state = state,
            dueDate = invoice?.dueDate,
            paidAt = order?.paidAt ?: invoice?.paidAt,
            lines = order?.items.orEmpty().map { PaymentLineResponse(it.name, it.size, it.quantity, it.price) },
            available = properties.enabled,
            now = now,
            mbway = if (open) lastAttempt(instruments) else null,
            multibanco = if (open) PaymentPageService.liveReference(target, instruments, now)?.toMultibanco() else null,
        )
    }

    private fun lastAttempt(instruments: List<IfthenpayTransaction>): MbwayAttemptResponse? {
        val last = instruments.filter { it.method == PaymentMethod.MBWAY_DIRECT }.maxByOrNull { it.createdAt!! }
        val state = when (last?.status) {
            TransactionStatus.PENDING -> MbwayAttemptState.WAITING
            TransactionStatus.REFUSED -> MbwayAttemptState.REFUSED
            TransactionStatus.EXPIRED -> MbwayAttemptState.EXPIRED
            TransactionStatus.FAILED -> MbwayAttemptState.FAILED
            else -> null
        }
        return state?.let { MbwayAttemptResponse(it, last!!.expiresAt!!, last.payerPhoneEnd) }
    }

    private fun IfthenpayTransaction.toMultibanco() =
        MultibancoResponse(entity = entity!!, reference = reference!!, amount = amount, expiresAt = expiresAt!!)
}
