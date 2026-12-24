package pt.adcca.service

import java.math.BigDecimal
import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.PlatformTransactionManager
import org.springframework.transaction.support.TransactionTemplate
import pt.adcca.config.IfthenpayProperties
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.ServiceUnavailableException
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.PaymentMethod
import pt.adcca.model.TransactionStatus
import pt.adcca.repository.IfthenpayTransactionRepository

/** The problem code when the payment page shows an amount or a state that is no longer right. */
const val PAYMENT_CHANGED = "PAYMENT_CHANGED"

internal fun requirePayments(properties: IfthenpayProperties) {
    if (!properties.enabled) throw ServiceUnavailableException(Messages.PAYMENT_UNAVAILABLE)
}

internal fun requirePayable(target: PaymentTarget, seenAmount: BigDecimal, now: Instant) {
    if (target.state(now) != PaymentState.OPEN) throw ConflictException(Messages.PAYMENT_NOT_OPEN, PAYMENT_CHANGED)
    if (target.amount.compareTo(seenAmount) != 0) {
        throw ConflictException(
            Messages.PAYMENT_AMOUNT_CHANGED.format(FeriasNotifier.money(target.amount)),
            PAYMENT_CHANGED,
        )
    }
}

/** What our payment page shows and does, the same for an invoice and a Loja order. */
@Service
class PaymentPageService(
    private val properties: IfthenpayProperties,
    private val client: IfthenpayClient,
    private val targets: PaymentTargets,
    private val transactionRepository: IfthenpayTransactionRepository,
    private val mbway: MbwayPaymentService,
    private val emailService: EmailService,
    private val clock: Clock,
    transactionManager: PlatformTransactionManager,
) {

    private val log = LoggerFactory.getLogger(PaymentPageService::class.java)
    private val transactions = TransactionTemplate(transactionManager)

    /** Reads what [token] opens, after asking ifthenpay about a request still waiting. */
    fun <T : Any> view(token: String, read: (PaymentTarget, List<IfthenpayTransaction>) -> T): T {
        if (properties.enabled) mbway.refresh(token)
        return transactions.execute {
            val target = targets.find(token)
            read(target, targets.instruments(target))
        }!!
    }

    /**
     * Issues a Multibanco reference for what [token] opens, unless it already has one that can be paid.
     * A Loja buyer also gets it by email; an invoice's email already carries its own.
     */
    fun issueMultibanco(token: String, seenAmount: BigDecimal) {
        requirePayments(properties)
        mbway.refresh(token)
        val order = transactions.execute { prepare(token, seenAmount) } ?: return
        val reference = try {
            client.createMultibancoReference(order.orderId, order.amount, order.description, order.days)
        } catch (e: IfthenpayException) {
            log.error("Could not issue a Multibanco reference on the payment page: {}", e.message)
            throw ServiceUnavailableException(Messages.PAYMENT_UNAVAILABLE)
        }
        transactions.executeWithoutResult { save(token, seenAmount, order, reference) }
    }

    /** What to ask ifthenpay for, worked out before the call so no lock is held during it. */
    private data class ReferenceOrder(
        val orderId: String,
        val amount: BigDecimal,
        val description: String,
        val lastDay: LocalDate,
        val days: Long,
    )

    private fun prepare(token: String, seenAmount: BigDecimal): ReferenceOrder? {
        val target = targets.lock(token)
        requirePayable(target, seenAmount, clock.instant())
        if (liveReference(target, targets.instruments(target), clock.instant()) != null) return null
        val lastDay = targets.lastDay(target)
        return ReferenceOrder(
            orderId = transactionRepository.nextOrderId().toString(),
            amount = target.amount,
            description = target.description,
            lastDay = lastDay,
            days = ChronoUnit.DAYS.between(LocalDate.now(clock), lastDay),
        )
    }

    private fun save(token: String, seenAmount: BigDecimal, order: ReferenceOrder, issued: MultibancoReference) {
        val target = targets.lock(token)
        val now = clock.instant()
        requirePayable(target, seenAmount, now)
        val instruments = targets.instruments(target)
        // A second click got one first; nobody saw this one, so it is simply not used.
        if (liveReference(target, instruments, now) != null) return
        instruments.filter { it.method == PaymentMethod.MULTIBANCO && it.status == TransactionStatus.PENDING }.forEach {
            it.status = if (it.isPayable(now)) TransactionStatus.SUPERSEDED else TransactionStatus.EXPIRED
            transactionRepository.save(it)
        }
        val expiresAt = order.lastDay.plusDays(1).atStartOfDay(clock.zone).toInstant()
        val instrument = targets.newInstrument(target, PaymentMethod.MULTIBANCO, expiresAt).apply {
            orderId = order.orderId
            entity = issued.entity
            reference = issued.reference
            requestId = issued.requestId
        }
        transactionRepository.save(instrument)
        if (target is PaymentTarget.OfShopOrder) emailService.sendShopOrderReference(target.order, instrument)
    }

    companion object {
        /** The reference the payer can use now for the current amount. */
        fun liveReference(
            target: PaymentTarget,
            instruments: List<IfthenpayTransaction>,
            now: Instant,
        ): IfthenpayTransaction? = instruments.firstOrNull {
            it.method == PaymentMethod.MULTIBANCO && it.status == TransactionStatus.PENDING &&
                it.amount.compareTo(target.amount) == 0 && it.isPayable(now)
        }

        private fun IfthenpayTransaction.isPayable(now: Instant) = expiresAt?.isAfter(now) == true
    }
}
