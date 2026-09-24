package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Season
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.GoogleCalendarEditorRepository
import pt.adcca.repository.SeasonRepository
import java.util.UUID

@Service
class SeasonService(
    private val seasonRepository: SeasonRepository,
    private val activityRepository: ActivityRepository,
    private val googleCalendarService: GoogleCalendarService,
    private val googleCalendarEditorRepository: GoogleCalendarEditorRepository,
    private val teamService: TeamService,
) {

    fun getAllSeasons(): List<Season> {
        return seasonRepository.findAll().sortedByDescending { it.name }
    }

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

            activitiesToCopy.forEach { source ->
                // startDate is intentionally reset (new season starts later); everything else,
                // including WhatsApp/capacity config, carries over to match createActivity.
                val copied = activityRepository.save(
                    Activity(
                        sport = source.sport,
                        level = source.level,
                        season = name,
                        schedule = source.schedule.toList(),
                        coach = source.coach,
                        price = source.price,
                        location = source.location,
                        program = source.program,
                        birthYears = source.birthYears.toList(),
                        schoolYears = source.schoolYears.toList(),
                        startDate = null,
                        note = source.note,
                        insuranceFee = source.insuranceFee,
                        annualEnrollmentFee = source.annualEnrollmentFee,
                        whatsappGroupLink = source.whatsappGroupLink,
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
     * Updates safe metadata on a season. The season name is immutable: it is used as a foreign key
     * by activities and enrollment submissions (which store the season by name), so renaming would
     * orphan those rows. A rename attempt is rejected; only safe fields are updated.
     */
    @Transactional
    fun updateSeason(id: UUID, name: String, googleCalendarId: String?): Season {
        val season = seasonRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.SEASON_NOT_FOUND) }

        if (name != season.name) {
            throw BadRequestException(Messages.SEASON_RENAME_NOT_ALLOWED)
        }

        season.googleCalendarId = googleCalendarId
        return seasonRepository.save(season)
    }

    @Transactional
    fun activateSeason(id: UUID): Season {
        val season = seasonRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.SEASON_NOT_FOUND) }
        seasonRepository.deactivateAll()
        season.isActive = true
        val saved = seasonRepository.save(season)

        // Auto-create season calendar if not already set
        if (saved.googleCalendarId == null) {
            val calendarId = googleCalendarService.createCalendar("ADCCA - ${saved.name}")
            if (calendarId != null) {
                saved.googleCalendarId = calendarId
                seasonRepository.save(saved)
                googleCalendarEditorRepository.findAll().forEach { editor ->
                    googleCalendarService.shareWithWriter(calendarId, editor.email)
                }
            }
        }

        return saved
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
