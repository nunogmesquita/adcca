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

/**
 * How an invoice can be paid; a method is null when it could not be issued (or ifthenpay is off).
 * With [pageUrl], our own payment page, there is no [mbwayLink]: the page asks the phone itself.
 */
data class PaymentInstruments(
    val multibanco: IfthenpayTransaction?,
    val mbwayLink: IfthenpayTransaction?,
    val pageUrl: String? = null,
) {
    /** Where the emails send the payer: our page or, while it is not used, ifthenpay's. */
    val payUrl: String? get() = pageUrl ?: mbwayLink?.payLinkUrl
}

/**
 * Keeps an invoice supplied with a Multibanco reference and an MB WAY link that are valid and
 * charge the invoice's current amount. When invoices are paid on our own page
 * ([pt.adcca.model.AssociationSettings.invoicesOnPaymentPage]) the link is that page, and no MB WAY
 * link is issued.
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

        val settings = settingsService.getSettings()
        val today = LocalDate.now(clock)
        val validUntil = maxOf(
            invoice.dueDate ?: today,
            today,
        ).plusDays(settings.paymentGraceDays.toLong())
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
        if (settings.invoicesOnPaymentPage) {
            // A link sent before may still be paid, unless it asks for another amount.
            pending.filter { it.method == PaymentMethod.MBWAY_LINK && !it.isLiveFor(invoice) }.forEach(::retire)
            val page = pageUrl(invoice)
            invoice.payLinkUrl = page
            return PaymentInstruments(multibanco, mbwayLink = null, pageUrl = page)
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
        val ofMethod = pending.filter { it.method == method }
        ofMethod.firstOrNull { it.isLiveFor(invoice) }?.let { return it }
        ofMethod.forEach(::retire)
        return try {
            transactionRepository.save(issue(transactionRepository.nextOrderId().toString()))
        } catch (e: IfthenpayException) {
            log.error("Could not issue {} for invoice {}: {}", method, invoice.id, e.message)
            null
        }
    }

    private fun IfthenpayTransaction.isLiveFor(invoice: Invoice) =
        amount.compareTo(invoice.netAmount) == 0 && isPayable()

    private fun IfthenpayTransaction.isPayable() = expiresAt?.isAfter(clock.instant()) == true

    private fun retire(instrument: IfthenpayTransaction) {
        instrument.status = if (instrument.isPayable()) TransactionStatus.SUPERSEDED else TransactionStatus.EXPIRED
        transactionRepository.save(instrument)
    }

    private fun pageUrl(invoice: Invoice) = "${properties.siteBaseUrl.trimEnd('/')}/pagar/${invoice.paymentToken}"

    private fun newInstrument(invoice: Invoice, orderId: String, method: PaymentMethod, validUntil: LocalDate) =
        IfthenpayTransaction(
            invoice = invoice,
            orderId = orderId,
            method = method,
            amount = invoice.netAmount,
            expiresAt = validUntil.plusDays(1).atStartOfDay(clock.zone).toInstant(),
        )

    private fun description(invoice: Invoice) = PaymentTarget.OfInvoice(invoice).description
}
