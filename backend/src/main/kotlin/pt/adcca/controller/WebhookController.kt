package pt.adcca.controller

import org.slf4j.LoggerFactory
import org.springframework.http.ResponseEntity
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import pt.adcca.model.Invoice
import pt.adcca.repository.InvoiceRepository
import pt.adcca.service.EmailService
import pt.adcca.service.IfthenpayService
import pt.adcca.service.ReceiptPdfService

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
    private val receiptPdfService: ReceiptPdfService,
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

        val result = ifthenpayService.processWebhook(amount, orderId, transactionId, antiPhishingKey)
        val invoice = result.invoice

        if (result.newlyPaid) {
            invoiceRepository.save(invoice)
            sendReceipt(invoice)
            log.info("Invoice {} marked as PAID", invoice.id)
        } else {
            log.info("Webhook replay for invoice {} — no action taken", invoice.id)
        }

        return ResponseEntity.ok("ok")
    }

    /**
     * Sends the payment receipt. Prefers the PDF-attached receipt (generated from the paid invoice,
     * which now carries an allocated receipt number); if PDF generation fails for any reason, falls
     * back to the plain HTML receipt so the parent is still notified. Receipt delivery must never
     * break the webhook acknowledgement, so a failure here is logged, not propagated.
     */
    private fun sendReceipt(invoice: Invoice) {
        val receiptNumber = invoice.receiptNumber
        if (receiptNumber == null) {
            log.warn("Invoice {} has no receipt number; sending plain receipt email", invoice.id)
            emailService.sendReceiptEmail(invoice, invoice.parent)
            return
        }
        try {
            val pdf = receiptPdfService.generate(invoice)
            emailService.sendReceiptEmailWithPdf(invoice, invoice.parent, pdf, receiptNumber)
        } catch (@Suppress("TooGenericExceptionCaught") e: Exception) {
            log.error(
                "Failed to generate/send PDF receipt for invoice {}; falling back to plain receipt: {}",
                invoice.id,
                e.message,
                e,
            )
            emailService.sendReceiptEmail(invoice, invoice.parent)
        }
    }
}
