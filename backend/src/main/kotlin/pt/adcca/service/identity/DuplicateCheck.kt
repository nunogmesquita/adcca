package pt.adcca.service.identity

import java.util.UUID
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component
import org.springframework.transaction.PlatformTransactionManager
import org.springframework.transaction.TransactionDefinition
import org.springframework.transaction.support.TransactionSynchronization
import org.springframework.transaction.support.TransactionSynchronizationManager
import org.springframework.transaction.support.TransactionTemplate
import pt.adcca.repository.AthleteRepository

/**
 * Entry point for every path that creates or changes an athlete's identity (enrollment, admin
 * create/edit, restore). Runs [DuplicateReviewRecorder.record] once the caller's transaction
 * commits, in a transaction of its own, so a failing check can never roll back the save that
 * triggered it (a database error inside the caller's transaction would abort it even if caught).
 * Outside a transaction it runs immediately. Failures are logged and swallowed.
 */
@Component
class DuplicateCheck(
    private val recorder: DuplicateReviewRecorder,
    private val athleteRepository: AthleteRepository,
    transactionManager: PlatformTransactionManager,
) {

    private val log = LoggerFactory.getLogger(DuplicateCheck::class.java)

    private val newTransaction = TransactionTemplate(transactionManager).apply {
        propagationBehavior = TransactionDefinition.PROPAGATION_REQUIRES_NEW
    }

    fun afterCommit(athleteId: UUID) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            run(athleteId)
            return
        }
        TransactionSynchronizationManager.registerSynchronization(
            object : TransactionSynchronization {
                override fun afterCommit() = run(athleteId)
            },
        )
    }

    @Suppress("TooGenericExceptionCaught")
    private fun run(athleteId: UUID) {
        try {
            newTransaction.executeWithoutResult {
                athleteRepository.findById(athleteId).ifPresent(recorder::record)
            }
        } catch (e: Exception) {
            log.warn("Failed to record duplicate review for athlete {}", athleteId, e)
        }
    }
}
