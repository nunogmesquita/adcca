package pt.adcca.service

import java.time.LocalDate
import java.time.YearMonth
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.model.FinancialEntry
import pt.adcca.repository.FinancialEntryRepository

/**
 * Generates the month's financial entries from recurring templates, in one transaction. Safe to run
 * every day: each template's month is done once, even when its copy is deleted afterwards.
 */
@Service
class RecurringEntryService(
    private val entryRepository: FinancialEntryRepository,
) {

    private val log = LoggerFactory.getLogger(RecurringEntryService::class.java)

    @Transactional
    fun generateForMonth(referenceDate: LocalDate): Int {
        val month = YearMonth.from(referenceDate)
        val due = entryRepository.findByIsRecurringTrueAndParentEntryIsNull()
            .filter { startedBefore(it, month) && !isExpired(it, month) && !isDone(it, month) }
        val missing = due.filter { !hasCopy(it, month) }
        missing.forEach { entryRepository.save(copyFor(it, month)) }
        due.forEach { it.lastGeneratedMonth = month.atDay(1) }

        if (missing.isNotEmpty()) log.info("Recurring entries generated for {}: {}", month, missing.size)
        return missing.size
    }

    private fun copyFor(template: FinancialEntry, month: YearMonth) = FinancialEntry(
        category = template.category,
        description = template.description,
        amount = template.amount,
        date = month.atDay(1),
        isRecurring = false,
        parentEntry = template,
        coach = template.coach,
    )

    /** A template is itself the entry of its own month, so its first copy is for the month after. */
    private fun startedBefore(template: FinancialEntry, month: YearMonth): Boolean =
        YearMonth.from(template.date).isBefore(month)

    private fun isExpired(template: FinancialEntry, month: YearMonth): Boolean =
        template.recurrenceEnd?.isBefore(month.atDay(1)) == true

    private fun isDone(template: FinancialEntry, month: YearMonth): Boolean =
        template.lastGeneratedMonth?.isBefore(month.atDay(1)) == false

    private fun hasCopy(template: FinancialEntry, month: YearMonth): Boolean =
        entryRepository.existsByParentEntryIdAndDateBetween(template.id!!, month.atDay(1), month.atEndOfMonth())
}
