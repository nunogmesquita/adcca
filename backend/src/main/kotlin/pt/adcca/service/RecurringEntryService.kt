package pt.adcca.service

import java.time.LocalDate
import java.time.YearMonth
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.model.FinancialEntry
import pt.adcca.repository.FinancialEntryRepository

/**
 * Generates the month's financial entries from recurring templates, in one transaction.
 * Idempotent: skips templates that already have a generated entry for the target month.
 */
@Service
class RecurringEntryService(
    private val entryRepository: FinancialEntryRepository,
) {

    private val log = LoggerFactory.getLogger(RecurringEntryService::class.java)

    @Transactional
    fun generateForMonth(referenceDate: LocalDate): Int {
        val targetMonth = YearMonth.from(referenceDate)
        val firstOfMonth = targetMonth.atDay(1)
        val lastOfMonth = targetMonth.atEndOfMonth()

        log.info("Recurring entry generation started for {}", targetMonth)

        val templates = entryRepository.findByIsRecurringTrueAndParentEntryIsNull()

        val toGenerate = templates
            .filter { startedBefore(it, targetMonth) }
            .filter { !isExpired(it, firstOfMonth) }
            .filter { !alreadyGenerated(it, firstOfMonth, lastOfMonth) }

        for (template in toGenerate) {
            val entry = FinancialEntry(
                category = template.category,
                description = template.description,
                amount = template.amount,
                date = firstOfMonth,
                isRecurring = false,
                parentEntry = template,
                coach = template.coach,
            )
            entryRepository.save(entry)
        }

        log.info("Recurring entry generation completed for {}: {} entries generated", targetMonth, toGenerate.size)
        return toGenerate.size
    }

    /** A template is itself the entry of its own month, so its first copy is for the month after. */
    private fun startedBefore(template: FinancialEntry, targetMonth: YearMonth): Boolean =
        YearMonth.from(template.date).isBefore(targetMonth)

    private fun isExpired(template: FinancialEntry, firstOfMonth: LocalDate): Boolean {
        val recurrenceEnd = template.recurrenceEnd ?: return false
        return recurrenceEnd.isBefore(firstOfMonth)
    }

    private fun alreadyGenerated(
        template: FinancialEntry,
        firstOfMonth: LocalDate,
        lastOfMonth: LocalDate,
    ): Boolean {
        return entryRepository.existsByParentEntryIdAndDateBetween(
            template.id!!,
            firstOfMonth,
            lastOfMonth,
        )
    }
}
