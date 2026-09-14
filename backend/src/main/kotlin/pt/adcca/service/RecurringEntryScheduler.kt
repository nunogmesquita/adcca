package pt.adcca.service

import net.javacrumbs.shedlock.spring.annotation.SchedulerLock
import org.slf4j.LoggerFactory
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import pt.adcca.model.FinancialEntry
import pt.adcca.repository.FinancialEntryRepository
import java.time.LocalDate
import java.time.YearMonth

/**
 * Monthly scheduled job that generates financial entries from recurring templates.
 * Runs on the 1st of each month at 07:00.
 * Idempotent: skips templates that already have a generated entry for the target month.
 */
@Component
class RecurringEntryScheduler(
    private val entryRepository: FinancialEntryRepository,
) {

    private val log = LoggerFactory.getLogger(RecurringEntryScheduler::class.java)

    @Scheduled(cron = "0 0 7 1 * *")
    @SchedulerLock(name = "recurringEntryGeneration", lockAtLeastFor = "5m", lockAtMostFor = "15m")
    fun run() {
        generateForMonth(LocalDate.now())
    }

    @Transactional
    fun generateForMonth(referenceDate: LocalDate): Int {
        val targetMonth = YearMonth.from(referenceDate)
        val firstOfMonth = targetMonth.atDay(1)
        val lastOfMonth = targetMonth.atEndOfMonth()

        log.info("Recurring entry generation started for {}", targetMonth)

        val templates = entryRepository.findByIsRecurringTrueAndParentEntryIsNull()

        val toGenerate = templates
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
