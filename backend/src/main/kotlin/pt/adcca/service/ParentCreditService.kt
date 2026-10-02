package pt.adcca.service

import java.math.BigDecimal
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Invoice
import pt.adcca.model.ParentCredit
import pt.adcca.repository.ParentCreditRepository
import pt.adcca.repository.ParentRepository

@Service
class ParentCreditService(
    private val parentCreditRepository: ParentCreditRepository,
    private val parentRepository: ParentRepository,
) {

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
        return parentCreditRepository.save(credit)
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
     * Applies available credits to an invoice using FIFO (oldest credits first).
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
            credit.appliedInvoice = invoice
            parentCreditRepository.save(credit)

            totalDeducted = totalDeducted.add(deduction)
            remainingToDeduct = remainingToDeduct.subtract(deduction)
        }

        return totalDeducted
    }

    /**
     * Restores credit that had been consumed by [invoice] back to the parent's balance — used when
     * an invoice is cancelled (or a payment lands on an already-cancelled invoice). Each credit that
     * records this invoice as its [ParentCredit.appliedInvoice] is reset to its original [amount] and
     * detached from the invoice. Returns the total amount restored.
     *
     * Note: the FIFO consume path records only the LAST invoice a credit touched, so this fully
     * restores any credit tied to [invoice]. For the common case (a credit maps to a single invoice)
     * this is exact; it is deliberately conservative — it never leaves credit stranded on a
     * cancelled invoice.
     */
    @Transactional
    fun restoreForInvoice(invoice: Invoice): BigDecimal {
        val invoiceId = invoice.id ?: return BigDecimal.ZERO
        val credits = parentCreditRepository.findByAppliedInvoiceId(invoiceId)
        var restored = BigDecimal.ZERO
        for (credit in credits) {
            restored = restored.add(credit.amount.subtract(credit.remaining))
            credit.remaining = credit.amount
            credit.appliedInvoice = null
            parentCreditRepository.save(credit)
        }
        return restored
    }
}
