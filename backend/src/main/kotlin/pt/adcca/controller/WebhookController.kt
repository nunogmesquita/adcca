package pt.adcca.controller

import org.slf4j.LoggerFactory
import org.springframework.http.ResponseEntity
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import pt.adcca.model.InvoiceStatus
import pt.adcca.repository.InvoiceRepository
import pt.adcca.service.EmailService
import pt.adcca.service.IfthenpayService
import java.time.Instant

/**
 * Public webhook endpoint for ifthenpay payment callbacks.
 * No authentication required — validated by anti-phishing key.
 *
 * ifthenpay sends a GET request with params: val, oid, tid, apk
 */
@RestController
@RequestMapping("/api/v1/webhooks")
class WebhookController(
    private val ifthenpayService: IfthenpayService,
    private val invoiceRepository: InvoiceRepository,
    private val emailService: EmailService,
) {

    private val log = LoggerFactory.getLogger(WebhookController::class.java)

    @GetMapping("/ifthenpay")
    @Transactional
    fun handleIfthenpayCallback(
        @RequestParam("val") amount: String,
        @RequestParam("oid") orderId: String,
        @RequestParam("tid") transactionId: String,
        @RequestParam("apk") antiPhishingKey: String,
    ): ResponseEntity<String> {
        log.info("ifthenpay webhook received: oid={}, val={}, tid={}", orderId, amount, transactionId)

        val transaction = ifthenpayService.validateWebhook(amount, orderId, transactionId, antiPhishingKey)

        val invoice = transaction.invoice
        invoice.status = InvoiceStatus.PAID
        invoice.paidAt = Instant.now()
        invoiceRepository.save(invoice)

        emailService.sendReceiptEmail(invoice, invoice.parent)

        log.info("Invoice {} marked as PAID", invoice.id)
        return ResponseEntity.ok("ok")
    }
}
