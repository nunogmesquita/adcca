package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import java.time.YearMonth
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.BusinessTime
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Coach
import pt.adcca.model.FinancialCategory
import pt.adcca.model.FinancialEntry
import pt.adcca.model.enums.FinancialSystemKey
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.FinancialCategoryRepository
import pt.adcca.repository.FinancialEntryRepository

/**
 * Manages coach payments, modeled as [FinancialEntry] COST rows in the
 * "Honorários" category linked to a coach. The assumed monthly fee is a
 * recurring template (expanded by [RecurringEntryScheduler] on the 1st);
 * extra payments are one-off entries.
 */
@Service
class CoachPaymentService(
    private val entryRepository: FinancialEntryRepository,
    private val categoryRepository: FinancialCategoryRepository,
    private val coachRepository: CoachRepository,
    private val financialEntryService: FinancialEntryService,
) {

    @Transactional(readOnly = true)
    fun listForCoach(coachId: UUID): List<FinancialEntry> {
        requireCoach(coachId)
        return entryRepository.findByCoachIdOrderByDateDesc(coachId)
    }

    @Transactional
    fun create(
        coachId: UUID,
        description: String,
        amount: BigDecimal,
        date: LocalDate,
        isRecurring: Boolean,
        recurrenceEnd: LocalDate?,
    ): FinancialEntry {
        val coach = requireCoach(coachId)
        val entry = FinancialEntry(
            category = honorariosCategory(),
            description = description.trim(),
            amount = amount,
            date = date,
            isRecurring = isRecurring,
            recurrenceEnd = recurrenceEnd,
            coach = coach,
        )
        return entryRepository.save(entry)
    }

    @Transactional
    fun update(
        coachId: UUID,
        paymentId: UUID,
        description: String,
        amount: BigDecimal,
        date: LocalDate,
        recurrenceEnd: LocalDate?,
    ): FinancialEntry {
        val entry = requireCoachPayment(coachId, paymentId)
        entry.description = description.trim()
        entry.amount = amount
        entry.date = date
        entry.recurrenceEnd = recurrenceEnd
        return entryRepository.save(entry)
    }

    @Transactional
    fun delete(coachId: UUID, paymentId: UUID) {
        requireCoachPayment(coachId, paymentId)
        // Reuse entry deletion semantics: deleting a recurring template also
        // removes its future generated children.
        financialEntryService.delete(paymentId)
    }

    /**
     * Keeps the coach's recurring monthly-fee template in sync with the coach's
     * [Coach.monthlyPayment]:
     * - set and no template   -> create template dated the 1st of this month
     * - set and template exists -> update amount, clear any recurrence end
     * - cleared (null)         -> stop future generation (recurrenceEnd = end of this month)
     * Past/generated entries are never touched.
     */
    @Transactional
    fun syncMonthlyTemplate(coach: Coach) {
        val coachId = coach.id ?: return
        val template = entryRepository.findByCoachIdAndIsRecurringTrueAndParentEntryIsNull(coachId)
        val monthly = coach.monthlyPayment

        if (monthly != null && monthly > BigDecimal.ZERO) {
            if (template == null) {
                entryRepository.save(
                    FinancialEntry(
                        category = honorariosCategory(),
                        description = MONTHLY_FEE_DESCRIPTION.format(coach.name),
                        amount = monthly,
                        date = YearMonth.now(BusinessTime.ZONE_ID).atDay(1),
                        isRecurring = true,
                        coach = coach,
                    ),
                )
            } else {
                template.amount = monthly
                template.recurrenceEnd = null
                entryRepository.save(template)
            }
        } else if (template != null) {
            // Stop future generation without deleting history.
            template.recurrenceEnd = YearMonth.now(BusinessTime.ZONE_ID).atEndOfMonth()
            entryRepository.save(template)
        }
    }

    /**
     * Winds down a coach's payments before the coach is deleted. The monthly template stops
     * generating from next month and its future entries go. Every entry is unlinked from the coach
     * and keeps their name in its description, so it stays readable in the finance view.
     */
    @Transactional
    fun closeForDeletion(coach: Coach) {
        val coachId = coach.id ?: return
        val today = BusinessTime.today()
        val entries = entryRepository.findByCoachIdOrderByDateDesc(coachId)
        entries.filter { it.isRecurring && it.parentEntry == null }.forEach { template ->
            entryRepository.deleteByParentEntryIdAndDateAfter(template.id!!, today)
            if (template.recurrenceEnd?.isBefore(today) != true) template.recurrenceEnd = today
        }
        val suffix = REMOVED_COACH_SUFFIX.format(coach.name)
        entries.forEach { entry ->
            // The database would clear the link on delete; clearing it here keeps the session in step.
            entry.coach = null
            if (!entry.description.contains(suffix)) {
                entry.description = (entry.description.take(DESCRIPTION_MAX - suffix.length - 1) + " " + suffix).trim()
            }
        }
        entryRepository.saveAll(entries)
    }

    private fun requireCoach(coachId: UUID): Coach =
        coachRepository.findById(coachId)
            .orElseThrow { NotFoundException(Messages.COACH_NOT_FOUND.format(coachId)) }

    private fun requireCoachPayment(coachId: UUID, paymentId: UUID): FinancialEntry {
        val entry = entryRepository.findById(paymentId)
            .orElseThrow { NotFoundException(Messages.COACH_PAYMENT_NOT_FOUND.format(paymentId)) }
        if (entry.coach?.id != coachId) {
            throw NotFoundException(Messages.COACH_PAYMENT_NOT_FOUND.format(paymentId))
        }
        return entry
    }

    private fun honorariosCategory(): FinancialCategory =
        categoryRepository.findBySystemKey(FinancialSystemKey.HONORARIOS)
            ?: throw NotFoundException(Messages.FINANCIAL_CATEGORY_NOT_FOUND.format(FinancialSystemKey.HONORARIOS))

    companion object {
        const val MONTHLY_FEE_DESCRIPTION = "Honorários mensais - %s"
        const val REMOVED_COACH_SUFFIX = "(%s, treinador removido)"
        private const val DESCRIPTION_MAX = 500
    }
}
