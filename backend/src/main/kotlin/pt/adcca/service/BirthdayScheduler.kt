package pt.adcca.service

import java.time.LocalDate
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock
import org.slf4j.LoggerFactory
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import pt.adcca.config.BusinessTime
import pt.adcca.error.NotFoundException
import pt.adcca.repository.AthleteRepository

@Component
class BirthdayScheduler(
    private val settingsService: SettingsService,
    private val seasonService: SeasonService,
    private val athleteRepository: AthleteRepository,
    private val emailService: EmailService,
) {

    private val log = LoggerFactory.getLogger(BirthdayScheduler::class.java)

    @Scheduled(cron = "0 0 8 * * *", zone = BusinessTime.ZONE)
    @SchedulerLock(name = "birthdayEmail", lockAtLeastFor = "5m", lockAtMostFor = "15m")
    fun run() {
        runForDate(BusinessTime.today())
    }

    fun runForDate(today: LocalDate) {
        if (!settingsService.getSettings().birthdayEmailEnabled) {
            log.debug("Birthday emails are disabled, skipping")
            return
        }

        val season = try {
            seasonService.getActiveSeason()
        } catch (e: NotFoundException) {
            log.warn("No active season available, skipping birthday emails", e)
            return
        }

        val athletes = athleteRepository.findBirthdayAthletesWithActiveEnrollment(
            month = today.monthValue,
            day = today.dayOfMonth,
            season = season.name,
        ) + leapDayBirthdays(today, season.name)
        var processed = 0
        var errors = 0

        for (athlete in athletes) {
            try {
                emailService.sendBirthdayEmail(athlete, today)
                processed++
            } catch (@Suppress("TooGenericExceptionCaught") e: RuntimeException) {
                log.error("Error sending birthday email for athlete {}: {}", athlete.id, e.message, e)
                errors++
            }
        }

        log.info("Birthday emails processed: {}, errors: {}", processed, errors)
    }

    /** Children born on 29 February are greeted on 28 February in the years without one. */
    private fun leapDayBirthdays(today: LocalDate, season: String) =
        if (today.monthValue == FEBRUARY && today.dayOfMonth == LEAP_EVE && !today.isLeapYear) {
            athleteRepository.findBirthdayAthletesWithActiveEnrollment(
                month = FEBRUARY,
                day = LEAP_DAY,
                season = season,
            )
        } else {
            emptyList()
        }

    private companion object {
        const val FEBRUARY = 2
        const val LEAP_EVE = 28
        const val LEAP_DAY = 29
    }
}
