package pt.adcca.service.cc

import java.time.LocalDate
import java.time.MonthDay
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.BusinessTime
import pt.adcca.model.Athlete
import pt.adcca.model.Coach
import pt.adcca.model.Parent
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository

/**
 * Finds athletes whose CC (Cartão de Cidadão) has expired or will expire soon, so an admin can ask
 * the parent for a new one. Every athlete not archived counts, enrolled or not; athletes with no CC
 * validity on file are ignored. Guardians (encarregados de educação) follow the same rule: the main
 * guardian of an athlete not archived.
 *
 * Technical-team members (coaches and staff) count when active on a team of the active season, or
 * heading one of its activities.
 *
 * "Soon" means before the earlier of the season's end ([seasonEndDate], always [SEASON_END]) and
 * [WARNING_DAYS] from today.
 */
@Service
class CcExpiryService(
    private val athleteRepository: AthleteRepository,
    private val coachRepository: CoachRepository,
    private val seasonRepository: SeasonRepository,
    private val parentRepository: ParentRepository,
) {

    /** Expired first, then soonest expiry. */
    @Transactional(readOnly = true)
    fun findExpiring(today: LocalDate = LocalDate.now(BusinessTime.ZONE_ID)): List<CcExpiry> =
        athleteRepository.findLiveWithCcValidityBefore(cutoff(today))
            .map { CcExpiry(it, statusOf(it.ccValidity!!, today)) }
            .sortedWith(compareBy<CcExpiry> { it.status.ordinal }.thenBy { it.athlete.ccValidity })

    /** Same rule and order as [findExpiring], for the technical team. */
    @Transactional(readOnly = true)
    fun findExpiringTeam(today: LocalDate = LocalDate.now(BusinessTime.ZONE_ID)): List<TeamCcExpiry> {
        val season = seasonRepository.findByIsActiveTrue().orElse(null) ?: return emptyList()
        val cutoff = minOf(seasonEndDate(season.name, SEASON_END, today), today.plusDays(WARNING_DAYS))
        return coachRepository.findOnSeasonWithCcValidityBefore(cutoff, season.name)
            .map { TeamCcExpiry(it, statusOf(it.ccValidity!!, today)) }
            .sortedWith(compareBy<TeamCcExpiry> { it.status.ordinal }.thenBy { it.coach.ccValidity })
    }

    /** Same rule and order as [findExpiring], for the main guardians of athletes not archived. */
    @Transactional(readOnly = true)
    fun findExpiringGuardians(today: LocalDate = LocalDate.now(BusinessTime.ZONE_ID)): List<GuardianCcExpiry> =
        parentRepository.findGuardiansWithCcValidityBefore(cutoff(today))
            .map { GuardianCcExpiry(it, statusOf(it.ccValidity!!, today)) }
            .sortedWith(compareBy<GuardianCcExpiry> { it.status.ordinal }.thenBy { it.parent.ccValidity })

    /**
     * EXPIRED or EXPIRING when a CC of [ccValidity] would be in the bell's CC alert today, else null
     * (no date, or valid past the cutoff). The detail pages offer "Pedir novo CC" only then.
     */
    @Transactional(readOnly = true)
    fun statusFor(ccValidity: LocalDate?, today: LocalDate = LocalDate.now(BusinessTime.ZONE_ID)): CcExpiryStatus? =
        ccValidity?.takeIf { it.isBefore(cutoff(today)) }?.let { statusOf(it, today) }

    /** The active season's end, or the next 31 July without one, capped at [WARNING_DAYS] from [today]. */
    private fun cutoff(today: LocalDate): LocalDate {
        val seasonEnd = seasonRepository.findByIsActiveTrue().orElse(null)
            ?.let { seasonEndDate(it.name, SEASON_END, today) }
            ?: nextSeasonEnd(today, SEASON_END)
        return minOf(seasonEnd, today.plusDays(WARNING_DAYS))
    }

    companion object {
        const val WARNING_DAYS = 60L

        /** Every season runs from 1 September to 31 July. */
        val SEASON_END: MonthDay = pt.adcca.service.SeasonDateWindow.END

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

data class TeamCcExpiry(val coach: Coach, val status: CcExpiryStatus)

data class GuardianCcExpiry(val parent: Parent, val status: CcExpiryStatus)

/** Declaration order is the bell's sort order. */
enum class CcExpiryStatus {
    EXPIRED, EXPIRING
}
