package pt.adcca.service

import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import pt.adcca.model.TransactionStatus
import pt.adcca.repository.IfthenpayTransactionRepository

/**
 * Records webhook processing failures in their own transaction.
 *
 * When [IfthenpayService.processWebhook] rejects a callback (e.g. amount mismatch) it throws, which
 * rolls back the webhook transaction. Marking the transaction as FAILED here with
 * [Propagation.REQUIRES_NEW] keeps that audit marker even though the outer transaction rolls back.
 * It is a separate bean so the transactional proxy applies (self-invocation would bypass it).
 *
 * A settled instrument (PAID or CREDITED) keeps its status: the money arrived, and downgrading it
 * would let reconciliation settle the same payment again and credit the parent twice.
 */
@Component
class IfthenpayFailureRecorder(
    private val transactionRepository: IfthenpayTransactionRepository,
) {

    private val log = LoggerFactory.getLogger(IfthenpayFailureRecorder::class.java)

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    fun markFailed(orderId: String) {
        val transaction = transactionRepository.findByOrderId(orderId) ?: return
        if (transaction.status in SETTLED) {
            log.error("Rejected callback for already-settled orderId={} ({}); status kept", orderId, transaction.status)
            return
        }
        transaction.status = TransactionStatus.FAILED
        transactionRepository.save(transaction)
    }

    private companion object {
        val SETTLED = setOf(TransactionStatus.PAID, TransactionStatus.CREDITED)
    }
}
