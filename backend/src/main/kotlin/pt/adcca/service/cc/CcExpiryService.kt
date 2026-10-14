package pt.adcca.service.cc

import java.time.LocalDate
import java.time.MonthDay
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.BusinessTime
import pt.adcca.model.Athlete
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.service.SettingsService

/**
 * Finds athletes whose CC (Cartão de Cidadão) has expired or will expire soon, so an admin can ask
 * the parent for a new one. Only live athletes with an ACTIVE or WAITLISTED enrollment in the
 * active season count; athletes with no CC validity on file are ignored.
 *
 * "Soon" means before the earlier of the active season's end ([seasonEndDate]) and
 * [WARNING_DAYS] from today.
 */
@Service
class CcExpiryService(
    private val athleteRepository: AthleteRepository,
    private val seasonRepository: SeasonRepository,
    private val settingsService: SettingsService,
) {

    /** Expired first, then soonest expiry. Empty when there is no active season. */
    @Transactional(readOnly = true)
    fun findExpiring(today: LocalDate = LocalDate.now(BusinessTime.ZONE_ID)): List<CcExpiry> {
        val season = seasonRepository.findByIsActiveTrue().orElse(null) ?: return emptyList()
        val cutoff = minOf(seasonEndDate(season.name, seasonEnd(), today), today.plusDays(WARNING_DAYS))
        return athleteRepository.findEnrolledWithCcValidityBefore(cutoff, season.name)
            .map { CcExpiry(it, statusOf(it.ccValidity!!, today)) }
            .sortedWith(compareBy<CcExpiry> { it.status.ordinal }.thenBy { it.athlete.ccValidity })
    }

    /** The configured day and month on which every season ends. */
    fun seasonEnd(): MonthDay = settingsService.getSettings().let { MonthDay.of(it.seasonEndMonth, it.seasonEndDay) }

    companion object {
        const val WARNING_DAYS = 60L

        /** First season end on or after [today]. */
        fun nextSeasonEnd(today: LocalDate, seasonEnd: MonthDay): LocalDate {
            val thisYear = seasonEnd.atYear(today.year)
            return if (thisYear.isBefore(today)) seasonEnd.atYear(today.year + 1) else thisYear
        }

        private val LAST_YEAR = Regex("(\\d{4})(?!.*\\d{4})")

        /**
         * End date of the season called [seasonName]: [seasonEnd] in the last four-digit year of the
         * name ("2026/2027" ends in 2027), so a season activated early still ends in its own year.
         * Names without a year fall back to the first season end on or after [today].
         */
        fun seasonEndDate(seasonName: String, seasonEnd: MonthDay, today: LocalDate): LocalDate =
            LAST_YEAR.find(seasonName)?.value?.toInt()?.let(seasonEnd::atYear) ?: nextSeasonEnd(today, seasonEnd)

        fun statusOf(ccValidity: LocalDate, today: LocalDate): CcExpiryStatus =
            if (ccValidity.isBefore(today)) CcExpiryStatus.EXPIRED else CcExpiryStatus.EXPIRING
    }
}

data class CcExpiry(val athlete: Athlete, val status: CcExpiryStatus)

/** Declaration order is the bell's sort order. */
enum class CcExpiryStatus {
    EXPIRED, EXPIRING
}
