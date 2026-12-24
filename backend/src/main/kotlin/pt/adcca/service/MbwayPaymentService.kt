package pt.adcca.service

import jakarta.persistence.EntityManager
import java.math.BigDecimal
import java.security.MessageDigest
import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.util.concurrent.ConcurrentHashMap
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.PlatformTransactionManager
import org.springframework.transaction.support.TransactionTemplate
import pt.adcca.config.IfthenpayProperties
import pt.adcca.config.SecurityEvent
import pt.adcca.config.SecurityEventLog
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.ServiceUnavailableException
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.PaymentMethod
import pt.adcca.model.TransactionStatus
import pt.adcca.repository.IfthenpayTransactionRepository

/**
 * MB WAY requests sent to the payer's phone from our own payment page.
 *
 * Every request is a payment of its own, saved before ifthenpay is asked and with no lock held during
 * the call. Its result comes from the signed notification ([notified]), from asking ifthenpay while
 * the page is open or by [MbwayStatusScheduler] ([refresh]), or from the usual callback; all of them
 * settle it through [PaymentSettlementService], so it doesn't matter which comes first.
 */
@Service
@Suppress("LongParameterList") // Its collaborators; splitting would only spread one flow
class MbwayPaymentService(
    private val properties: IfthenpayProperties,
    private val client: IfthenpayClient,
    private val targets: PaymentTargets,
    private val transactionRepository: IfthenpayTransactionRepository,
    private val settlementService: PaymentSettlementService,
    private val invoiceDeliveryService: InvoiceDeliveryService,
    private val phoneLimit: MbwayPhoneLimit,
    private val entityManager: EntityManager,
    private val clock: Clock,
    transactionManager: PlatformTransactionManager,
) {

    private val log = LoggerFactory.getLogger(MbwayPaymentService::class.java)
    private val transactions = TransactionTemplate(transactionManager)

    /** When ifthenpay was last asked about a waiting request, by our order id. */
    private val lastAsked = ConcurrentHashMap<String, Instant>()

    /**
     * Asks [phone] to pay what [token] opens. Returns once ifthenpay took the request, or when it did
     * not answer: the phone may have been asked then, so the request stays waiting and is never sent twice.
     *
     * @param seenAmount the amount on the payer's screen; a different one is refused
     */
    fun request(token: String, phone: String, seenAmount: BigDecimal) {
        requirePayments(properties)
        refresh(token)
        val instrument = open(token, phone, seenAmount)
        val requestId = try {
            client.requestMbway(
                orderId = instrument.orderId,
                amount = instrument.amount,
                phone = phone,
                description = instrument.description,
                notificationUrl = notificationUrl(instrument.orderId),
            )
        } catch (e: IfthenpayException) {
            if (e.outcomeUnknown) {
                log.warn("MB WAY request {} got no answer; waiting for its result: {}", instrument.orderId, e.message)
                return
            }
            log.warn("MB WAY request {} was not accepted: {}", instrument.orderId, e.message)
            close(instrument.orderId, TransactionStatus.FAILED)
            throw ServiceUnavailableException(Messages.PAYMENT_MBWAY_FAILED)
        }
        update(instrument.orderId) { it.requestId = it.requestId ?: requestId }
    }

    /** Brings the waiting requests of what [token] opens up to date with ifthenpay. */
    fun refresh(token: String) {
        val waiting = transactions.execute { waitingOrderIds(targets.find(token)) }.orEmpty()
        waiting.forEach(::refreshRequest)
    }

    /** Asks ifthenpay about one waiting request, unless it was just asked. */
    fun refreshRequest(orderId: String) {
        val request = transactionRepository.findByOrderId(orderId)?.takeIf { it.status == TransactionStatus.PENDING }
            ?: return
        val now = clock.instant()
        val ended = request.expiresAt!!.plus(LAST_SECOND_MARGIN).isBefore(now)
        val requestId = request.requestId
        if (requestId != null) {
            if (!askedJustNow(orderId, now)) ask(orderId, requestId, ended)
        } else if (ended) {
            close(orderId, TransactionStatus.EXPIRED)
        }
    }

    private fun ask(orderId: String, requestId: String, ended: Boolean) {
        val answer = try {
            client.mbwayStatus(requestId)
        } catch (e: IfthenpayException) {
            log.warn("Could not check MB WAY request {}: {}", orderId, e.message)
            return
        }
        apply(orderId, requestId, if (answer == MbwayStatus.WAITING && ended) MbwayStatus.EXPIRED else answer, null)
    }

    /**
     * The result ifthenpay sends once, signed with our MB WAY key over the order id, amount and request
     * id. The signature is what makes it believable: the address alone proves nothing.
     */
    fun notified(orderId: String, requestId: String, status: MbwayStatus, at: Instant?, signature: String?) {
        val request = transactionRepository.findByOrderId(orderId)
            ?.takeIf { properties.enabled && it.method == PaymentMethod.MBWAY_DIRECT }
            ?: throw BadRequestException(PaymentSettlementService.INVALID_CALLBACK)
        if (!isSigned(request, requestId, signature)) {
            SecurityEventLog.warn(SecurityEvent.WEBHOOK_BAD_SIGNATURE, "MB WAY result with a wrong signature")
            throw BadRequestException(PaymentSettlementService.INVALID_CALLBACK)
        }
        log.info("MB WAY result: orderId={}, status={}, requestId={}", orderId, status, requestId)
        apply(orderId, requestId, status, at)
    }

    private fun apply(orderId: String, requestId: String, status: MbwayStatus, paidAt: Instant?) {
        when (status) {
            MbwayStatus.PAID -> settle(orderId, requestId, paidAt)
            MbwayStatus.REFUSED -> close(orderId, TransactionStatus.REFUSED)
            MbwayStatus.EXPIRED -> close(orderId, TransactionStatus.EXPIRED)
            MbwayStatus.FAILED -> close(orderId, TransactionStatus.FAILED)
            MbwayStatus.WAITING -> Unit
        }
    }

    private fun settle(orderId: String, requestId: String, paidAt: Instant?) {
        transactions.execute {
            // ifthenpay charges exactly what the request asked for, so its own amount is the paid one.
            val amount = transactionRepository.findByOrderId(orderId)!!.amount
            val result = settlementService.settle(orderId, amount, paidAt, requestId)
            if (result.newlyPaid) result.invoice?.let(invoiceDeliveryService::sendReceipt)
        }
        lastAsked.remove(orderId)
    }

    private data class Opened(val orderId: String, val amount: BigDecimal, val description: String)

    private fun open(token: String, phone: String, seenAmount: BigDecimal): Opened = transactions.execute {
        val target = targets.lock(token)
        requirePayable(target, seenAmount, clock.instant())
        if (waitingOrderIds(target).isNotEmpty()) {
            throw ConflictException(Messages.PAYMENT_MBWAY_WAITING, MBWAY_WAITING)
        }
        phoneLimit.check(phone)
        val instrument = targets.newInstrument(target, PaymentMethod.MBWAY_DIRECT, clock.instant().plus(TIME_TO_ACCEPT))
        instrument.payerPhoneEnd = phone.takeLast(PHONE_END)
        transactionRepository.save(instrument)
        Opened(instrument.orderId, instrument.amount, target.description)
    }!!

    private fun waitingOrderIds(target: PaymentTarget): List<String> = targets.instruments(target)
        .filter { it.method == PaymentMethod.MBWAY_DIRECT && it.status == TransactionStatus.PENDING }
        .map { it.orderId }

    /** Ends a request that was not paid; one that a payment reached meanwhile is left as it is. */
    private fun close(orderId: String, status: TransactionStatus) {
        update(orderId) { if (it.status == TransactionStatus.PENDING) it.status = status }
        lastAsked.remove(orderId)
    }

    private fun update(orderId: String, change: (IfthenpayTransaction) -> Unit) {
        transactions.executeWithoutResult {
            val instrument = transactionRepository.findByOrderId(orderId) ?: return@executeWithoutResult
            targets.lockOf(instrument)
            // A payment may have settled it while we waited for the lock.
            entityManager.refresh(instrument)
            change(instrument)
            transactionRepository.save(instrument)
        }
    }

    private fun askedJustNow(orderId: String, now: Instant): Boolean {
        var justNow = false
        lastAsked.compute(orderId) { _, last ->
            justNow = last != null && last.plus(ASK_EVERY).isAfter(now)
            if (justNow) last else now
        }
        return justNow
    }

    private fun isSigned(request: IfthenpayTransaction, requestId: String, signature: String?): Boolean {
        if (signature.isNullOrBlank()) return false
        val given = signature.trim().lowercase().toByteArray()
        // ifthenpay documents "11.55"; a round amount may come as "12.00" or "12", which are the same money.
        return listOf(request.amount.setScale(2), request.amount.stripTrailingZeros())
            .map { sign("${request.orderId}${it.toPlainString()}$requestId", properties.mbwayKey).toByteArray() }
            .fold(false) { matches, expected -> MessageDigest.isEqual(expected, given) || matches }
    }

    private fun notificationUrl(orderId: String): String? = properties.notificationBaseUrl.trimEnd('/')
        .takeIf { it.isNotBlank() }
        ?.let { "$it/api/v1/webhooks/ifthenpay/mbway/$orderId" }

    companion object {
        /** The problem code when a request is already waiting on a phone. */
        const val MBWAY_WAITING = "MBWAY_WAITING"

        /** How long the payer has to accept, set by MB WAY. */
        val TIME_TO_ACCEPT: Duration = Duration.ofMinutes(4)

        /** Extra wait before calling a request over, for one accepted at the very end. */
        val LAST_SECOND_MARGIN: Duration = Duration.ofSeconds(15)
        private val ASK_EVERY: Duration = Duration.ofSeconds(5)
        private const val PHONE_END = 3
        private const val HMAC = "HmacSHA256"

        /** ifthenpay's signature of [text]: HMAC-SHA256 with [key], in lower-case hex. */
        internal fun sign(text: String, key: String): String {
            val mac = Mac.getInstance(HMAC).apply { init(SecretKeySpec(key.toByteArray(), HMAC)) }
            return mac.doFinal(text.toByteArray()).joinToString("") { "%02x".format(it) }
        }
    }
}
