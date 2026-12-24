package pt.adcca.controller

import org.slf4j.LoggerFactory
import org.springframework.http.ResponseEntity
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestHeader
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.MbwayResultNotification
import pt.adcca.service.IfthenpayService
import pt.adcca.service.InvoiceDeliveryService
import pt.adcca.service.MbwayPaymentService
import pt.adcca.service.MbwayStatus
import pt.adcca.service.SettlementOutcome

/**
 * Public webhook endpoint for ifthenpay payment callbacks.
 * No authentication required — validated by anti-phishing key.
 *
 * The callback URLs registered in the ifthenpay backoffice (one per key) are:
 *  - Multibanco: `key=[ANTI_PHISHING_KEY]&orderId=[ORDER_ID]&amount=[AMOUNT]&requestId=[REQUEST_ID]
 *    &entity=[ENTITY]&reference=[REFERENCE]&payment_datetime=[PAYMENT_DATETIME]&payment_method=MB`
 *  - MB WAY (Pay By Link): the same, with `orderId=[ID]`, no `requestId`/`reference`, and
 *    `payment_method=[PAYMENT_METHOD]`.
 *
 * (Shown wrapped; each is one query string on `/api/v1/webhooks/ifthenpay`.)
 *
 * `key` and `amount` are required, and `orderId` for Multibanco. `entity` and `reference` are sent too (ifthenpay's
 * support asked for `entity` in the Multibanco template) but not read: the order id already
 * identifies the instrument.
 */
@RestController
@RequestMapping("/api/v1/webhooks")
class WebhookController(
    private val ifthenpayService: IfthenpayService,
    private val invoiceDeliveryService: InvoiceDeliveryService,
    private val mbwayPaymentService: MbwayPaymentService,
) {

    private val log = LoggerFactory.getLogger(WebhookController::class.java)

    @GetMapping("/ifthenpay")
    @Transactional
    @Suppress("LongParameterList") // One parameter per query parameter ifthenpay sends
    fun handleIfthenpayCallback(
        @RequestParam("key") antiPhishingKey: String,
        @RequestParam("orderId", required = false) orderId: String?,
        @RequestParam("amount") amount: String,
        @RequestParam("requestId", required = false) requestId: String?,
        @RequestParam("payment_datetime", required = false) paymentDatetime: String?,
        @RequestParam("payment_method", required = false) paymentMethod: String?,
    ): ResponseEntity<String> {
        val result = ifthenpayService.processWebhook(
            antiPhishingKey = antiPhishingKey,
            orderId = orderId.orEmpty(),
            amount = amount,
            requestId = requestId,
            paymentDatetime = paymentDatetime,
            paymentMethod = paymentMethod,
        )

        when (result.outcome) {
            SettlementOutcome.PAID -> result.invoice?.let(invoiceDeliveryService::sendReceipt)
            SettlementOutcome.CREDITED -> log.warn("Payment for {} could not settle it", result.target)
            SettlementOutcome.IGNORED -> log.info("Callback for {} needed no action", result.target)
        }
        return ResponseEntity.ok("ok")
    }

    /**
     * The final result of an MB WAY request made from our payment page, sent once to the address given
     * with that request (it carries our order id) and signed.
     */
    @PostMapping("/ifthenpay/mbway/{orderId}")
    fun handleMbwayResult(
        @PathVariable orderId: String,
        @RequestHeader("X-Ifthenpay-Signature", required = false) signature: String?,
        @RequestBody result: MbwayResultNotification,
    ): ResponseEntity<String> {
        mbwayPaymentService.notified(
            orderId = orderId,
            requestId = result.requestId,
            status = MbwayStatus.of(result.status),
            at = ifthenpayService.paidAtOf(result.updatedAt),
            signature = signature,
        )
        return ResponseEntity.ok("ok")
    }
}
