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
import pt.adcca.repository.SeasonRepository

@Service
class SeasonService(
    private val seasonRepository: SeasonRepository,
    private val activityRepository: ActivityRepository,
    private val teamService: TeamService,
) {

    fun getAllSeasons(): List<Season> {
        return seasonRepository.findAll().sortedByDescending { it.name }
    }

    /** The active season's name, or null before any season is active. */
    @Transactional(readOnly = true)
    fun findActiveSeasonName(): String? = seasonRepository.findByIsActiveTrue().map { it.name }.orElse(null)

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

        if (seasonRepository.findByName(name).isPresent) {
            throw BadRequestException(Messages.SEASON_ALREADY_EXISTS.format(name))
        }

        val season = seasonRepository.save(Season(name = name))

        if (copyFromSeason != null && !activityIdsToCopy.isNullOrEmpty()) {
            val activitiesToCopy = activityRepository.findAllById(activityIdsToCopy)
                .filter { it.season == copyFromSeason }

            // A group keeps its ages, so its birth years move with the season: copying 2025/2026
            // into 2026/2027 turns 2015-2016 into 2016-2017.
            val yearShift = CalendarRules.seasonStartYear(name) - CalendarRules.seasonStartYear(copyFromSeason)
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

    @Transactional
    fun activateSeason(id: UUID): Season {
        val season = seasonRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.SEASON_NOT_FOUND) }
        seasonRepository.deactivateAll()
        season.isActive = true
        return seasonRepository.save(season)
    }

    @Transactional
    fun deleteSeason(id: UUID) {
        val season = seasonRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.SEASON_NOT_FOUND) }
        if (season.isActive) {
            throw BadRequestException(Messages.DELETING_SEASON_ERROR)
        }
        val activities = activityRepository.findBySeason(season.name)
        if (activities.isNotEmpty()) {
            throw BadRequestException(
                "Não é possível eliminar a época '${season.name}' " +
                    "porque tem ${activities.size} atividade(s) associada(s)",
            )
        }
        seasonRepository.delete(season)
    }
}
