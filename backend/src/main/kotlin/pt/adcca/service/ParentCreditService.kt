package pt.adcca.service

import java.math.BigDecimal
import java.util.UUID
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.CreditAllocation
import pt.adcca.model.Invoice
import pt.adcca.model.ParentCredit
import pt.adcca.repository.CreditAllocationRepository
import pt.adcca.repository.ParentCreditRepository
import pt.adcca.repository.ParentRepository

@Service
class ParentCreditService(
    private val parentCreditRepository: ParentCreditRepository,
    private val parentRepository: ParentRepository,
    private val allocationRepository: CreditAllocationRepository,
) {

    private val log = LoggerFactory.getLogger(ParentCreditService::class.java)

    @Transactional
    fun addCredit(parentId: UUID, amount: BigDecimal, reason: String): ParentCredit {
        val parent = parentRepository.findById(parentId)
            .orElseThrow { NotFoundException(Messages.PARENT_NOT_FOUND.format(parentId)) }

        if (amount <= BigDecimal.ZERO) {
            throw BadRequestException(Messages.VALUE_POSITIVE)
        }

        val credit = ParentCredit(
            parent = parent,
            amount = amount,
            remaining = amount,
            reason = reason.trim(),
        )
        return parentCreditRepository.save(credit).also {
            log.info("Credit {} of {} added for parent {}", it.id, amount, parentId)
        }
    }

    @Transactional(readOnly = true)
    fun getAvailableBalance(parentId: UUID): BigDecimal {
        return parentCreditRepository.getAvailableBalance(parentId)
    }

    @Transactional(readOnly = true)
    fun listByParent(parentId: UUID): List<ParentCredit> {
        return parentCreditRepository.findByParentId(parentId)
    }

    /**
     * Applies available credits to an invoice using FIFO (oldest credits first), recording how much
     * of each credit paid [invoice] so a later cancel or reduction gives exactly that back.
     * Returns the total amount deducted.
     */
    @Transactional
    fun applyToInvoice(parentId: UUID, invoice: Invoice, maxAmount: BigDecimal): BigDecimal {
        val availableCredits = parentCreditRepository
            .findByParentIdAndRemainingGreaterThan(parentId, BigDecimal.ZERO)
            .sortedBy { it.createdAt }

        var remainingToDeduct = maxAmount
        var totalDeducted = BigDecimal.ZERO

        for (credit in availableCredits) {
            if (remainingToDeduct <= BigDecimal.ZERO) break

            val deduction = credit.remaining.min(remainingToDeduct)
            credit.remaining = credit.remaining.subtract(deduction)
            parentCreditRepository.save(credit)
            allocationRepository.save(CreditAllocation(credit = credit, invoice = invoice, amount = deduction))

            totalDeducted = totalDeducted.add(deduction)
            remainingToDeduct = remainingToDeduct.subtract(deduction)
        }

        if (totalDeducted.signum() > 0) {
            log.info("Applied {} of parent {}'s credit to invoice {}", totalDeducted, parentId, invoice.id)
        }
        return totalDeducted
    }

    /**
     * Gives back every credit amount that paid [invoice], used when it is cancelled (or a payment
     * lands on an already-cancelled invoice). Returns the total amount restored.
     */
    @Transactional
    fun restoreForInvoice(invoice: Invoice): BigDecimal {
        val invoiceId = invoice.id ?: return BigDecimal.ZERO
        return release(invoiceId, allocationRepository.findByInvoiceIdOrderByCreatedAtDesc(invoiceId), null)
    }

    /**
     * Gives back [amount] of the credit that paid [invoice], newest allocation first, when the invoice
     * shrank below the credit applied to it. Any part not covered by recorded allocations (credit
     * applied before they existed) becomes a new credit, so nothing is lost and nothing is doubled.
     */
    @Transactional
    fun releaseFromInvoice(invoice: Invoice, amount: BigDecimal, reason: String) {
        if (amount <= BigDecimal.ZERO) return
        val invoiceId = requireNotNull(invoice.id) { "Invoice must be saved" }
        val released = release(invoiceId, allocationRepository.findByInvoiceIdOrderByCreatedAtDesc(invoiceId), amount)
        val uncovered = amount.subtract(released)
        if (uncovered > BigDecimal.ZERO) addCredit(invoice.parent.id!!, uncovered, reason)
    }

    /** Returns up to [limit] (all when null) of [allocations] to their credits. */
    private fun release(invoiceId: UUID, allocations: List<CreditAllocation>, limit: BigDecimal?): BigDecimal {
        var released = BigDecimal.ZERO
        for (allocation in allocations) {
            val left = limit?.subtract(released) ?: allocation.amount
            if (left <= BigDecimal.ZERO) break
            val give = allocation.amount.min(left)
            val credit = allocation.credit
            credit.remaining = credit.remaining.add(give).min(credit.amount)
            parentCreditRepository.save(credit)
            if (give.compareTo(allocation.amount) == 0) {
                allocationRepository.delete(allocation)
            } else {
                allocation.amount = allocation.amount.subtract(give)
                allocationRepository.save(allocation)
            }
            released = released.add(give)
        }
        if (released.signum() > 0) log.info("Gave back {} of credit from invoice {}", released, invoiceId)
        return released
    }
}
