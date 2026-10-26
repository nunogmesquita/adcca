package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Component
import org.springframework.transaction.support.TransactionSynchronization
import org.springframework.transaction.support.TransactionSynchronizationManager
import pt.adcca.model.Invoice

/**
 * Tells parents about cancelled invoices with one email per parent per action, however many
 * invoices the action cancelled: deleting an enrollment billed over two months cancels two
 * invoices, and a bulk delete runs one transaction per row.
 *
 * Within a transaction the invoices are gathered and told once it is about to commit. Inside
 * [batch] they are gathered across the batch's transactions instead, once each one committed, and
 * told when the batch ends; a row whose transaction rolled back is never told.
 *
 * Inside [collect] a parent's cancelled invoices are handed back instead, for a caller that tells
 * the parent about them in its own email.
 */
@Component
class CancelledInvoiceNotices(private val emailService: EmailService) {

    private data class Notice(val parentId: UUID, val email: String, val name: String, val invoice: CancelledInvoice)

    private class Collected(val parentId: UUID, val invoices: MutableList<CancelledInvoice> = mutableListOf())

    private val batch = ThreadLocal<MutableList<Notice>?>()
    private val collected = ThreadLocal<Collected?>()

    /** Records that [invoice] was cancelled; its parent is told as described above. */
    fun cancelled(invoice: Invoice) {
        val parent = invoice.parent
        collected.get()?.takeIf { it.parentId == parent.id }?.let {
            it.invoices += CancelledInvoice.of(invoice)
            return
        }
        val notice = Notice(parent.id!!, parent.email, parent.name, CancelledInvoice.of(invoice))
        val transactional = TransactionSynchronizationManager.isSynchronizationActive() &&
            !TransactionSynchronizationManager.isCurrentTransactionReadOnly()
        if (transactional) pendingInTransaction() += notice else deliver(listOf(notice))
    }

    /** Runs [block], telling each parent once at the end about every invoice it cancelled. */
    fun <T> batch(block: () -> T): T {
        if (batch.get() != null) return block()
        val gathered = mutableListOf<Notice>()
        batch.set(gathered)
        try {
            return block()
        } finally {
            batch.remove()
            send(gathered)
        }
    }

    /**
     * Runs [block] and returns, with its result, the invoices of [parentId] it cancelled; that
     * parent is not told about them here. Other parents' invoices are told as usual.
     */
    fun <T> collect(parentId: UUID, block: () -> T): Pair<T, List<CancelledInvoice>> {
        val outer = collected.get()
        val own = Collected(parentId)
        collected.set(own)
        try {
            return block() to own.invoices
        } finally {
            collected.set(outer)
        }
    }

    @Suppress("UNCHECKED_CAST")
    private fun pendingInTransaction(): MutableList<Notice> {
        (TransactionSynchronizationManager.getResource(this) as MutableList<Notice>?)?.let { return it }
        val pending = mutableListOf<Notice>()
        TransactionSynchronizationManager.bindResource(this, pending)
        TransactionSynchronizationManager.registerSynchronization(
            object : TransactionSynchronization {
                // Emails are queued before the commit (EmailService sends them once it commits);
                // a batch only takes the notices of a transaction that did commit.
                override fun beforeCommit(readOnly: Boolean) {
                    if (batch.get() == null) send(pending)
                }

                override fun afterCommit() {
                    batch.get()?.addAll(pending)
                }

                override fun afterCompletion(status: Int) {
                    TransactionSynchronizationManager.unbindResourceIfPossible(this@CancelledInvoiceNotices)
                }
            },
        )
        return pending
    }

    private fun deliver(notices: List<Notice>) {
        batch.get()?.addAll(notices) ?: send(notices)
    }

    private fun send(notices: List<Notice>) {
        notices.groupBy { it.parentId }.values.forEach { own ->
            emailService.sendInvoicesCancelled(own.first().email, own.first().name, own.map { it.invoice })
        }
    }
}
