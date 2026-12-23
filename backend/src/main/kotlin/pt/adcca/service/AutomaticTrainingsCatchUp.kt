package pt.adcca.service

import java.time.Clock
import java.time.LocalDate
import org.slf4j.LoggerFactory
import org.springframework.boot.context.event.ApplicationReadyEvent
import org.springframework.context.event.EventListener
import org.springframework.stereotype.Component
import org.springframework.transaction.support.TransactionTemplate
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamRepository

/**
 * Teams made before trainings were automatic, and whose coach never created any, get theirs at
 * start-up: only the ones still to come, so nobody is asked for the attendance of past months. A
 * team that already has trainings is left as it is.
 */
@Component
class AutomaticTrainingsCatchUp(
    private val seasonRepository: SeasonRepository,
    private val teamRepository: TeamRepository,
    private val automaticTrainings: AutomaticTrainingsService,
    private val transaction: TransactionTemplate,
    private val clock: Clock,
) {

    private val log = LoggerFactory.getLogger(AutomaticTrainingsCatchUp::class.java)

    @EventListener(ApplicationReadyEvent::class)
    fun onStartup() {
        catchUp()
    }

    /** Returns how many teams got their trainings. One team that fails doesn't stop the others. */
    fun catchUp(): Int {
        val today = LocalDate.now(clock)
        val seasons = seasonRepository.findAll().map { it.name }.filter { name ->
            runCatching { !CalendarRules.defaultTrainingPeriod(name).second.isBefore(today) }.getOrDefault(false)
        }
        if (seasons.isEmpty()) return 0
        val done = teamRepository.findIdsWithoutTrainings(seasons).count { id ->
            try {
                transaction.executeWithoutResult {
                    teamRepository.findByIdWithDetails(id)?.let(automaticTrainings::sync)
                }
                true
            } catch (@Suppress("TooGenericExceptionCaught") e: Exception) {
                log.warn("Creating the trainings of team {} failed: {}", id, e.message)
                false
            }
        }
        if (done > 0) log.info("Created the trainings of {} team(s) that had none", done)
        return done
    }
}
