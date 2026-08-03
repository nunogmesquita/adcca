package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Invoice
import pt.adcca.model.ParentCredit
import pt.adcca.repository.ParentCreditRepository
import pt.adcca.repository.ParentRepository
import java.math.BigDecimal
import java.util.UUID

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
}
