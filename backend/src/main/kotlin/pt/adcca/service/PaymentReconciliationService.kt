package pt.adcca.service

import java.time.Clock
import java.time.LocalDateTime
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.PlatformTransactionManager
import org.springframework.transaction.support.TransactionTemplate
import pt.adcca.config.BusinessTime
import pt.adcca.config.IfthenpayProperties
import pt.adcca.error.BadRequestException
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.PaymentMethod
import pt.adcca.model.TransactionStatus

/**
 * What a reconciliation run found. [anomalies] are payments that look like ours but do not add up,
 * plus instruments we hold as settled that ifthenpay does not list.
 */
data class ReconciliationResult(
    val checked: Int,
    val paid: Int,
    val credited: Int,
    val alreadySettled: Int,
    val anomalies: Int,
    val failed: Int,
)

/**
 * Catches payments whose callback never arrived (an outage on our side, a callback that kept
 * failing) by comparing ifthenpay's own list of received payments with our instruments, and
 * settling the ones we missed through [PaymentSettlementService], exactly as the callback would.
 *
 * ifthenpay lists every payment on the account, including other merchants' payments made with the
 * keys the association shares with EmJogo. A row is only acted on when it matches one of our
 * instruments by order id, payment method, amount and (for Multibanco) reference; anything else
 * that carries one of our order ids is reported as an anomaly instead of being settled.
 *
 * It also checks the other way round: an instrument settled before today that ifthenpay does not
 * list was marked paid by a callback no real payment backs (a forged callback, say), and is
 * reported as an anomaly. Today's payments are left out, as the listing may lag behind callbacks.
 */
@Service
class PaymentReconciliationService(
    private val client: IfthenpayClient,
    private val transactionRepository: pt.adcca.repository.IfthenpayTransactionRepository,
    private val settlementService: PaymentSettlementService,
    private val invoiceDeliveryService: InvoiceDeliveryService,
    private val properties: IfthenpayProperties,
    transactionManager: PlatformTransactionManager,
    private val clock: Clock = Clock.system(BusinessTime.ZONE_ID),
) {

    private val log = LoggerFactory.getLogger(PaymentReconciliationService::class.java)

    private val transactions = TransactionTemplate(transactionManager)

    /** Looks at the last `reconciliationLookbackDays` days of payments. */
    fun reconcile(): ReconciliationResult {
        val to = LocalDateTime.now(clock)
        val from = to.minusDays(properties.reconciliationLookbackDays).toLocalDate().atStartOfDay()
        val payments = client.listPayments(from, to).filter { it.amount.signum() > 0 }

        val ours = transactionRepository.findAllByOrderIdIn(payments.map { it.orderId }).associateBy { it.orderId }
        val tally = payments.groupingBy { handle(it, ours[it.orderId]) }.eachCount()
        val unlisted = reportSettledButUnlisted(from, to, payments.mapTo(HashSet()) { it.orderId })

        val result = ReconciliationResult(
            checked = payments.size - (tally[Outcome.NOT_OURS] ?: 0),
            paid = tally[Outcome.PAID] ?: 0,
            credited = tally[Outcome.CREDITED] ?: 0,
            alreadySettled = tally[Outcome.ALREADY_SETTLED] ?: 0,
            anomalies = (tally[Outcome.ANOMALY] ?: 0) + unlisted,
            failed = tally[Outcome.FAILED] ?: 0,
        )
        log.info("RECONCILIATION_COMPLETED {}", result)
        return result
    }

    /** Settled instruments paid from [from] up to the start of [to]'s day that the listing lacks. */
    private fun reportSettledButUnlisted(from: LocalDateTime, to: LocalDateTime, listed: Set<String>): Int {
        val unlisted = transactionRepository.findAllByStatusInAndPaidAtGreaterThanEqualAndPaidAtLessThan(
            SETTLED,
            from.atZone(clock.zone).toInstant(),
            to.toLocalDate().atStartOfDay(clock.zone).toInstant(),
        ).filter { it.orderId !in listed }
        unlisted.forEach {
            log.error(
                "RECONCILIATION_ANOMALY orderId={} is {} (paid {}) but ifthenpay does not list it",
                it.orderId,
                it.status,
                it.paidAt,
            )
        }
        return unlisted.size
    }

    private enum class Outcome { NOT_OURS, PAID, CREDITED, ALREADY_SETTLED, ANOMALY, FAILED }

    private fun handle(payment: ListedPayment, instrument: IfthenpayTransaction?): Outcome =
        when {
            instrument == null -> Outcome.NOT_OURS // someone else's payment (EmJogo)
            !matches(payment, instrument) -> {
                log.error(
                    "RECONCILIATION_ANOMALY orderId={} listed as {} {} ref={} but ours is {} {} ref={}",
                    payment.orderId,
                    payment.entity,
                    payment.amount,
                    payment.reference,
                    instrument.method,
                    instrument.amount,
                    instrument.reference,
                )
                Outcome.ANOMALY
            }
            instrument.status == TransactionStatus.PAID || instrument.status == TransactionStatus.CREDITED ->
                Outcome.ALREADY_SETTLED
            else -> settleSafely(payment, instrument)
        }

    private fun settleSafely(payment: ListedPayment, instrument: IfthenpayTransaction): Outcome =
        try {
            when (settle(payment, instrument)) {
                SettlementOutcome.PAID -> Outcome.PAID
                SettlementOutcome.CREDITED -> Outcome.CREDITED
                SettlementOutcome.IGNORED -> Outcome.ALREADY_SETTLED
            }
        } catch (e: BadRequestException) {
            log.error("RECONCILIATION_ANOMALY orderId={} rejected: {}", payment.orderId, e.message)
            Outcome.ANOMALY
        } catch (@Suppress("TooGenericExceptionCaught") e: RuntimeException) {
            log.error("RECONCILIATION_FAILED orderId={}: {}", payment.orderId, e.message, e)
            Outcome.FAILED
        }

    /**
     * One payment per transaction, so a failure on one does not undo the others. The listing has no
     * request id; the payment already matched the instrument's reference, so its own is passed on.
     */
    private fun settle(payment: ListedPayment, instrument: IfthenpayTransaction): SettlementOutcome =
        transactions.execute {
            val result = settlementService.settle(payment.orderId, payment.amount, payment.paidAt, instrument.requestId)
            if (result.newlyPaid) {
                log.warn(
                    "Reconciliation settled {} (orderId={}); the callback never arrived",
                    result.target,
                    payment.orderId,
                )
                result.invoice?.let(invoiceDeliveryService::sendReceipt)
            }
            result.outcome
        }

    private fun matches(payment: ListedPayment, instrument: IfthenpayTransaction): Boolean {
        if (payment.amount.compareTo(instrument.amount) != 0) return false
        return when (instrument.method) {
            PaymentMethod.MULTIBANCO ->
                payment.entity == MB && payment.reference?.filter { it.isDigit() } == instrument.reference
            PaymentMethod.MBWAY_LINK, PaymentMethod.MBWAY_DIRECT -> payment.entity == MBWAY
        }
    }

    private companion object {
        const val MB = "MB"
        const val MBWAY = "MBWAY"
        val SETTLED = setOf(TransactionStatus.PAID, TransactionStatus.CREDITED)
    }
}
