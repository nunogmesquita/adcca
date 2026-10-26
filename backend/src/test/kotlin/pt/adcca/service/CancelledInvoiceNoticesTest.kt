package pt.adcca.service

import java.math.BigDecimal
import java.util.UUID
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.eq
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.verifyNoMoreInteractions
import org.springframework.transaction.support.TransactionSynchronization
import org.springframework.transaction.support.TransactionSynchronizationManager
import pt.adcca.model.Invoice
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation

class CancelledInvoiceNoticesTest {

    private val emailService = mock<EmailService>()
    private val notices = CancelledInvoiceNotices(emailService)

    private val ana = parent("Ana", "ana@example.com")
    private val rui = parent("Rui", "rui@example.com")

    private fun parent(name: String, email: String) =
        Parent(name = name, email = email, relation = ParentRelation.MAE).apply { id = UUID.randomUUID() }

    private fun invoice(parent: Parent, month: String) = Invoice(
        parent = parent,
        referenceMonth = month,
        grossAmount = BigDecimal.ZERO,
        netAmount = BigDecimal.ZERO,
    ).apply { id = UUID.randomUUID() }

    @AfterEach
    fun clearSynchronization() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.clearSynchronization()
        }
        TransactionSynchronizationManager.unbindResourceIfPossible(notices)
    }

    /** Opens a pretend transaction and returns a way to commit (or roll back) it. */
    private fun inTransaction(block: () -> Unit): (Boolean) -> Unit {
        TransactionSynchronizationManager.initSynchronization()
        block()
        val synchronizations = TransactionSynchronizationManager.getSynchronizations()
        TransactionSynchronizationManager.clearSynchronization()
        return { commit ->
            if (commit) synchronizations.forEach { it.beforeCommit(false) }
            if (commit) synchronizations.forEach { it.afterCommit() }
            val status = if (commit) TransactionSynchronization.STATUS_COMMITTED else TransactionSynchronization.STATUS_ROLLED_BACK
            synchronizations.forEach { it.afterCompletion(status) }
        }
    }

    @Test
    fun `outside a transaction the parent is told right away`() {
        notices.cancelled(invoice(ana, "2026-10"))

        verify(emailService).sendInvoicesCancelled(
            "ana@example.com",
            "Ana",
            listOf(CancelledInvoice("2026-10", BigDecimal.ZERO)),
        )
    }

    @Test
    fun `one transaction tells each parent once, about all their invoices`() {
        val finish = inTransaction {
            notices.cancelled(invoice(ana, "2026-09"))
            notices.cancelled(invoice(ana, "2026-10"))
            notices.cancelled(invoice(rui, "2026-10"))
        }
        verify(emailService, never()).sendInvoicesCancelled(any(), any(), any())

        finish(true)

        verify(emailService).sendInvoicesCancelled(
            eq("ana@example.com"),
            eq("Ana"),
            eq(listOf(CancelledInvoice("2026-09", BigDecimal.ZERO), CancelledInvoice("2026-10", BigDecimal.ZERO))),
        )
        verify(emailService).sendInvoicesCancelled(eq("rui@example.com"), eq("Rui"), any())
        verifyNoMoreInteractions(emailService)
    }

    @Test
    fun `a rolled back transaction tells nobody`() {
        inTransaction { notices.cancelled(invoice(ana, "2026-10")) }(false)

        verify(emailService, never()).sendInvoicesCancelled(any(), any(), any())
    }

    @Test
    fun `a batch tells each parent once, leaving out rows that rolled back`() {
        notices.batch {
            inTransaction { notices.cancelled(invoice(ana, "2026-09")) }(true)
            inTransaction { notices.cancelled(invoice(ana, "2026-10")) }(true)
            inTransaction { notices.cancelled(invoice(ana, "2026-11")) }(false)
            verify(emailService, never()).sendInvoicesCancelled(any(), any(), any())
        }

        verify(emailService).sendInvoicesCancelled(
            "ana@example.com",
            "Ana",
            listOf(CancelledInvoice("2026-09", BigDecimal.ZERO), CancelledInvoice("2026-10", BigDecimal.ZERO)),
        )
        verifyNoMoreInteractions(emailService)
    }

    @Test
    fun `collecting hands back the parent's invoices instead of telling them`() {
        lateinit var collected: List<CancelledInvoice>
        val finish = inTransaction {
            collected = notices.collect(ana.id!!) {
                notices.cancelled(invoice(ana, "2026-10"))
                notices.cancelled(invoice(rui, "2026-10"))
            }.second
        }
        finish(true)

        assertEquals(listOf(CancelledInvoice("2026-10", BigDecimal.ZERO)), collected)
        verify(emailService).sendInvoicesCancelled(eq("rui@example.com"), eq("Rui"), any())
        verifyNoMoreInteractions(emailService)
    }

    @Test
    fun `after collecting the parent is told again`() {
        notices.collect(ana.id!!) { notices.cancelled(invoice(ana, "2026-09")) }
        notices.cancelled(invoice(ana, "2026-10"))

        verify(emailService).sendInvoicesCancelled(
            "ana@example.com",
            "Ana",
            listOf(CancelledInvoice("2026-10", BigDecimal.ZERO)),
        )
        verifyNoMoreInteractions(emailService)
    }
}
