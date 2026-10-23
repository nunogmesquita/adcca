package pt.adcca.service

import org.springframework.transaction.support.TransactionSynchronization
import org.springframework.transaction.support.TransactionSynchronizationManager

/**
 * Runs [action] once the surrounding transaction has committed, so side effects on other systems
 * (Cognito, S3) never happen for work that is then rolled back. Outside a transaction it runs now.
 */
internal fun runAfterCommit(action: () -> Unit) {
    if (!TransactionSynchronizationManager.isSynchronizationActive()) {
        action()
        return
    }
    TransactionSynchronizationManager.registerSynchronization(
        object : TransactionSynchronization {
            override fun afterCommit() {
                action()
            }
        },
    )
}
