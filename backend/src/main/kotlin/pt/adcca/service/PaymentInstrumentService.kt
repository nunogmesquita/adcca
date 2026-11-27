package pt.adcca.service

import java.time.Clock
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.BusinessTime
import pt.adcca.config.IfthenpayProperties
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.Invoice
import pt.adcca.model.PaymentMethod
import pt.adcca.model.TransactionStatus
import pt.adcca.repository.IfthenpayTransactionRepository

/** The payable instruments of an invoice; a method is null when it could not be issued (or ifthenpay is off). */
data class PaymentInstruments(
    val multibanco: IfthenpayTransaction?,
    val mbwayLink: IfthenpayTransaction?,
)

/**
 * Keeps an invoice supplied with a Multibanco reference and an MB WAY link that are valid and
 * charge the invoice's current amount.
 *
 * Instruments stay valid until the invoice's Vencimento plus the configured grace period, so a
 * reminder reuses what the parent already has. A new one is issued only when the old one expired
 * or the amount changed; the old one is then marked SUPERSEDED (or EXPIRED). ifthenpay cannot
 * cancel a reference, so a superseded instrument may still be paid; the webhook turns that into
 * parent credit.
 *
 * Each method is handled on its own: if one call to ifthenpay fails, the other is still issued and
 * the failure is logged, because the email must go out either way.
 */
@Service
class PaymentInstrumentService(
    private val properties: IfthenpayProperties,
    private val client: IfthenpayClient,
    private val transactionRepository: IfthenpayTransactionRepository,
    private val settingsService: SettingsService,
    private val clock: Clock = Clock.system(BusinessTime.ZONE_ID),
) {

    private val log = LoggerFactory.getLogger(PaymentInstrumentService::class.java)

    @Transactional
    fun ensureLivePair(invoice: Invoice): PaymentInstruments {
        if (!properties.enabled) return PaymentInstruments(null, null)

        val today = LocalDate.now(clock)
        val validUntil = maxOf(
            invoice.dueDate ?: today,
            today,
        ).plusDays(settingsService.getSettings().paymentGraceDays.toLong())
        val pending = transactionRepository.findAllByInvoiceIdAndStatus(invoice.id!!, TransactionStatus.PENDING)

        val multibanco = liveOrIssue(invoice, pending, PaymentMethod.MULTIBANCO) { orderId ->
            val reference = client.createMultibancoReference(
                orderId = orderId,
                amount = invoice.netAmount,
                description = description(invoice),
                expiryDays = ChronoUnit.DAYS.between(today, validUntil),
            )
            newInstrument(invoice, orderId, PaymentMethod.MULTIBANCO, validUntil).apply {
                entity = reference.entity
                this.reference = reference.reference
                requestId = reference.requestId
            }
        }
        val mbwayLink = liveOrIssue(invoice, pending, PaymentMethod.MBWAY_LINK) { orderId ->
            val link = client.createMbwayPayByLink(
                orderId = orderId,
                amount = invoice.netAmount,
                description = description(invoice),
                validUntil = validUntil,
            )
            newInstrument(invoice, orderId, PaymentMethod.MBWAY_LINK, validUntil).apply {
                payLinkUrl = link.url
                pinCode = link.pinCode
            }
        }

        // The admin screens and emails still read the link from the invoice until they move to instruments.
        invoice.payLinkUrl = mbwayLink?.payLinkUrl
        return PaymentInstruments(multibanco, mbwayLink)
    }

    /**
     * Marks every pending instrument of [invoice] as SUPERSEDED, e.g. after its amount changed or
     * it was cancelled. Nothing new is issued; the next send or reminder does that.
     */
    @Transactional
    fun supersedePending(invoice: Invoice) {
        transactionRepository.findAllByInvoiceIdAndStatus(invoice.id!!, TransactionStatus.PENDING).forEach {
            it.status = TransactionStatus.SUPERSEDED
            transactionRepository.save(it)
        }
    }

    private fun liveOrIssue(
        invoice: Invoice,
        pending: List<IfthenpayTransaction>,
        method: PaymentMethod,
        issue: (orderId: String) -> IfthenpayTransaction,
    ): IfthenpayTransaction? {
        val now = clock.instant()
        val ofMethod = pending.filter { it.method == method }
        ofMethod.firstOrNull { it.amount.compareTo(invoice.netAmount) == 0 && it.expiresAt?.isAfter(now) == true }
            ?.let { return it }

        ofMethod.forEach {
            val stillPayable = it.expiresAt?.isAfter(now) == true
            it.status = if (stillPayable) TransactionStatus.SUPERSEDED else TransactionStatus.EXPIRED
            transactionRepository.save(it)
        }
        return try {
            transactionRepository.save(issue(transactionRepository.nextOrderId().toString()))
        } catch (e: IfthenpayException) {
            log.error("Could not issue {} for invoice {}: {}", method, invoice.id, e.message)
            null
        }
    }

    private fun newInstrument(invoice: Invoice, orderId: String, method: PaymentMethod, validUntil: LocalDate) =
        IfthenpayTransaction(
            invoice = invoice,
            orderId = orderId,
            method = method,
            amount = invoice.netAmount,
            expiresAt = validUntil.plusDays(1).atStartOfDay(clock.zone).toInstant(),
        )

    private fun description(invoice: Invoice) =
        if (invoice.feriasEditionName() != null) {
            "ADCCA - Ferias Desportivas ${invoice.referenceMonth}"
        } else {
            "ADCCA - Pagamento ${invoice.referenceMonth}"
        }
}
