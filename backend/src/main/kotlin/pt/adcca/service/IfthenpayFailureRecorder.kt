package pt.adcca.service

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
 */
@Component
class IfthenpayFailureRecorder(
    private val transactionRepository: IfthenpayTransactionRepository,
) {

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    fun markFailed(orderId: String) {
        val transaction = transactionRepository.findByOrderId(orderId) ?: return
        transaction.status = TransactionStatus.FAILED
        transactionRepository.save(transaction)
    }
}
