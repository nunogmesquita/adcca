package pt.adcca.controller

import org.slf4j.LoggerFactory
import org.springframework.http.ResponseEntity
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import pt.adcca.service.IfthenpayService
import pt.adcca.service.InvoiceDeliveryService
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
 * `key`, `orderId` and `amount` are required. `entity` and `reference` are sent too (ifthenpay's
 * support asked for `entity` in the Multibanco template) but not read: the order id already
 * identifies the instrument.
 */
@RestController
@RequestMapping("/api/v1/webhooks")
class WebhookController(
    private val ifthenpayService: IfthenpayService,
    private val invoiceDeliveryService: InvoiceDeliveryService,
) {

    private val log = LoggerFactory.getLogger(WebhookController::class.java)

    @GetMapping("/ifthenpay")
    @Transactional
    @Suppress("LongParameterList") // One parameter per query parameter ifthenpay sends
    fun handleIfthenpayCallback(
        @RequestParam("key") antiPhishingKey: String,
        @RequestParam("orderId") orderId: String,
        @RequestParam("amount") amount: String,
        @RequestParam("requestId", required = false) requestId: String?,
        @RequestParam("payment_datetime", required = false) paymentDatetime: String?,
        @RequestParam("payment_method", required = false) paymentMethod: String?,
    ): ResponseEntity<String> {
        val result = ifthenpayService.processWebhook(
            antiPhishingKey = antiPhishingKey,
            orderId = orderId,
            amount = amount,
            requestId = requestId,
            paymentDatetime = paymentDatetime,
            paymentMethod = paymentMethod,
        )

        when (result.outcome) {
            SettlementOutcome.PAID -> invoiceDeliveryService.sendReceipt(result.invoice)
            SettlementOutcome.CREDITED -> log.warn("Payment for invoice {} became parent credit", result.invoice.id)
            SettlementOutcome.IGNORED -> log.info("Callback for invoice {} needed no action", result.invoice.id)
        }
        return ResponseEntity.ok("ok")
    }
}
