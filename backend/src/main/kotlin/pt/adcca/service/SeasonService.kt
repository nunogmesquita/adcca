package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Season
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.findActiveName

@Service
class SeasonService(
    private val seasonRepository: SeasonRepository,
    private val activityRepository: ActivityRepository,
    private val teamService: TeamService,
    private val enrollmentRepository: EnrollmentRepository,
) {

    fun getAllSeasons(): List<Season> {
        return seasonRepository.findAll().sortedByDescending { it.name }
    }

    /** The active season's name, or null before any season is active. */
    @Transactional(readOnly = true)
    fun findActiveSeasonName(): String? = seasonRepository.findActiveName()

    fun getActiveSeason(): Season {
        return seasonRepository.findByIsActiveTrue()
            .orElseThrow { NotFoundException(Messages.SEASON_NO_ACTIVE) }
    }

    @Transactional
    fun createSeason(
        name: String,
        copyFromSeason: String?,
        activityIdsToCopy: List<UUID>?,
    ): Season {
        if (!name.matches(Regex("""\d{4}/\d{4}"""))) {
            throw BadRequestException(Messages.SEASON_INVALID_FORMAT)
        }
        // Consecutive years ("2027/2028"), or a 400.
        val startYear = CalendarRules.seasonStartYear(name)

        if (seasonRepository.findByName(name).isPresent) {
            throw BadRequestException(Messages.SEASON_ALREADY_EXISTS.format(name))
        }
        requireNextSeason(startYear)
        if (copyFromSeason != null && CalendarRules.seasonStartYear(copyFromSeason) != startYear - 1) {
            throw BadRequestException(Messages.SEASON_COPY_NOT_PREVIOUS.format(seasonName(startYear - 1)))
        }

        val season = seasonRepository.save(Season(name = name))

        if (copyFromSeason != null && !activityIdsToCopy.isNullOrEmpty()) {
            val activitiesToCopy = activityRepository.findAllById(activityIdsToCopy)
                .filter { it.season == copyFromSeason }

            // A group keeps its ages, so its birth years move with the season: copying 2025/2026
            // into 2026/2027 turns 2015-2016 into 2016-2017. Only the season before can be copied.
            val yearShift = 1
            activitiesToCopy.forEach { source ->
                // startDate is intentionally reset (new season starts later); birth years shift with
                // the season; everything else, including WhatsApp/calendar/capacity config, carries
                // over to match createActivity.
                val copied = activityRepository.save(
                    Activity(
                        sport = source.sport,
                        level = source.level,
                        season = name,
                        schedule = source.schedule.toList(),
                        coach = source.coach,
                        kit = source.kit,
                        price = source.price,
                        location = source.location,
                        program = source.program,
                        birthYears = source.birthYears.map { it + yearShift },
                        schoolYears = source.schoolYears.toList(),
                        startDate = null,
                        note = source.note,
                        insuranceFee = source.insuranceFee,
                        annualEnrollmentFee = source.annualEnrollmentFee,
                        whatsappGroupLink = source.whatsappGroupLink,
                        googleCalendarLink = source.googleCalendarLink,
                        maxAthletes = source.maxAthletes,
                        waitlistEnabled = source.waitlistEnabled,
                    ),
                )
                // Mirror createActivity: every activity gets its default team up front.
                teamService.getOrCreateDefaultTeam(copied.id!!)
            }
        }

        return season
    }

    /**
     * Only the season right after the latest one can be created, so a typo can neither skip a
     * year nor go back to one; the very first season may be any.
     */
    private fun requireNextSeason(startYear: Int) {
        val latest = seasonRepository.findAll()
            .mapNotNull { runCatching { CalendarRules.seasonStartYear(it.name) }.getOrNull() }
            .maxOrNull() ?: return
        if (startYear != latest + 1) {
            throw BadRequestException(Messages.SEASON_NOT_NEXT.format(seasonName(latest + 1), seasonName(latest)))
        }
    }

    private fun seasonName(startYear: Int) = "$startYear/${startYear + 1}"

    @Transactional
    fun activateSeason(id: UUID): Season {
        val season = seasonRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.SEASON_NOT_FOUND) }
        seasonRepository.deactivateAll()
        season.isActive = true
        return seasonRepository.save(season)
    }

    /**
     * Deletes an inactive season with its activities (their teams and everything under them go
     * with them), as long as nobody is enrolled in any of them yet: a season created by mistake or
     * copied too early. A season with enrollments stays.
     */
    @Transactional
    fun deleteSeason(id: UUID) {
        val season = seasonRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.SEASON_NOT_FOUND) }
        if (season.isActive) {
            throw BadRequestException(Messages.DELETING_SEASON_ERROR)
        }
        val activities = activityRepository.findBySeason(season.name)
        val enrollments = activities.sumOf { enrollmentRepository.findByActivityId(it.id!!).size }
        if (enrollments > 0) {
            throw BadRequestException(Messages.SEASON_HAS_ENROLLMENTS.format(season.name, enrollments))
        }
        activityRepository.deleteAll(activities)
        seasonRepository.delete(season)
    }
}
