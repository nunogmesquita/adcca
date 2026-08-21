package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AvailableAthleteResponse
import pt.adcca.controller.dto.MyTeamResponse
import pt.adcca.controller.dto.ScheduleSlotRequest
import pt.adcca.controller.dto.toMyTeamResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.ScheduleSlot
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId
import pt.adcca.model.enums.Weekday
import pt.adcca.config.GoogleCalendarProperties
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.GoogleCalendarEditorRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamAthleteRepository
import pt.adcca.repository.TeamCompetitionRepository
import pt.adcca.repository.TeamRepository
import java.util.UUID

@Service
class TeamService(
    private val teamRepository: TeamRepository,
    private val teamAthleteRepository: TeamAthleteRepository,
    private val activityRepository: ActivityRepository,
    private val athleteRepository: AthleteRepository,
    private val coachRepository: CoachRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val seasonRepository: SeasonRepository,
    private val teamCompetitionRepository: TeamCompetitionRepository,
    private val googleCalendarService: GoogleCalendarService,
    private val googleCalendarProperties: GoogleCalendarProperties,
    private val googleCalendarEditorRepository: GoogleCalendarEditorRepository,
) {

    fun getTeamsBySeasonAndSport(season: String?, sport: String, level: String? = null): List<Team> {
        val resolvedSeason = season ?: getActiveSeasonName()
        return if (level != null) {
            teamRepository.findBySeasonAndSportAndLevel(
                season = resolvedSeason,
                sport = sport,
                level = level,
            )
        } else {
            teamRepository.findBySeasonAndSport(
                season = resolvedSeason,
                sport = sport,
            )
        }
    }

    fun getTeamsByActivity(activityId: UUID): List<Team> {
        return teamRepository.findByActivityIdWithDetails(activityId)
    }

    fun getAvailableAthletes(season: String?, sport: String, level: String?): List<AvailableAthleteResponse> {
        val resolvedSeason = season ?: getActiveSeasonName()
        val enrollments = if (level != null) {
            enrollmentRepository.findActiveBySeasonAndSportAndLevel(resolvedSeason, sport, level)
        } else {
            enrollmentRepository.findActiveBySeasonAndSport(resolvedSeason, sport)
        }

        // Get teams for this sport+level to find already-assigned athletes
        val teams = if (level != null) {
            teamRepository.findBySeasonAndSportAndLevel(resolvedSeason, sport, level)
        } else {
            teamRepository.findBySeasonAndSport(resolvedSeason, sport)
        }
        val assignedAthleteIds = teams.flatMap { it.teamAthletes }.map { it.athlete.id!! }.toSet()

        // Deduplicate athletes (one athlete may be enrolled in multiple activities)
        return enrollments
            .map { it.athlete }
            .distinctBy { it.id }
            .filter { it.id!! !in assignedAthleteIds }
            .map {
                AvailableAthleteResponse(
                    id = it.id!!,
                    name = it.name,
                    birthDate = it.birthDate.toString(),
                    gender = it.gender.name,
                )
            }
    }

    fun getTeamById(id: UUID): Team {
        return teamRepository.findByIdWithDetails(id)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(id))
    }

    @Transactional
    fun createTeam(
        activityId: UUID,
        name: String,
        coachIds: List<UUID>?,
        schedule: List<ScheduleSlotRequest>? = null,
    ): Team {
        val activity = activityRepository.findByIdWithLevel(activityId)
            ?: throw NotFoundException(Messages.ACTIVITY_NOT_FOUND.format(activityId))

        if (teamRepository.existsByActivityIdAndName(activityId = activityId, name = name)) {
            throw BadRequestException(Messages.TEAM_NAME_EXISTS.format(name))
        }

        val coaches = resolveCoaches(coachIds)

        val team = Team(
            name = name,
            activity = activity,
            coaches = coaches.toMutableSet(),
            schedule = schedule?.map { it.toScheduleSlot() },
        )
        return teamRepository.save(team)
    }

    @Transactional
    fun updateTeam(
        id: UUID,
        name: String,
        coachIds: List<UUID>?,
        schedule: List<ScheduleSlotRequest>? = null,
    ): Team {
        val team = teamRepository.findByIdWithDetails(id)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(id))

        // Check for duplicate name within the same activity (excluding current team)
        if (name != team.name && teamRepository.existsByActivityIdAndName(
                activityId = team.activity.id!!,
                name = name,
            )
        ) {
            throw BadRequestException(Messages.TEAM_NAME_EXISTS.format(name))
        }

        val coaches = resolveCoaches(coachIds)

        team.name = name
        team.coaches = coaches.toMutableSet()
        team.schedule = schedule?.map { it.toScheduleSlot() }
        return teamRepository.save(team)
    }

    @Transactional
    fun deleteTeam(id: UUID) {
        val team = teamRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.TEAM_NOT_FOUND.format(id)) }
        teamRepository.delete(team)
    }

    @Transactional
    fun addAthletes(teamId: UUID, athleteIds: List<UUID>, jerseyNumbers: Map<UUID, Int?>? = null): Team {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))

        for (athleteId in athleteIds) {
            if (teamAthleteRepository.existsByIdTeamIdAndIdAthleteId(teamId = teamId, athleteId = athleteId)) {
                continue // Skip already assigned athletes
            }

            val athlete = athleteRepository.findById(athleteId)
                .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }

            val jerseyNumber = jerseyNumbers?.get(athleteId)

            val teamAthlete = TeamAthlete(
                id = TeamAthleteId(teamId = teamId, athleteId = athleteId),
                team = team,
                athlete = athlete,
                jerseyNumber = jerseyNumber,
            )
            team.teamAthletes.add(teamAthlete)
        }

        return teamRepository.save(team)
    }

    @Transactional
    fun removeAthlete(teamId: UUID, athleteId: UUID) {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))

        val removed = team.teamAthletes.removeIf { it.id.athleteId == athleteId }
        if (!removed) {
            throw NotFoundException(Messages.TEAM_ATHLETE_NOT_MEMBER.format(athleteId, teamId))
        }

        teamRepository.save(team)
    }

    @Transactional
    fun updateAthleteJerseyNumber(teamId: UUID, athleteId: UUID, jerseyNumber: Int?): Team {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))

        val teamAthlete = team.teamAthletes.find { it.id.athleteId == athleteId }
            ?: throw NotFoundException(Messages.TEAM_ATHLETE_NOT_MEMBER.format(athleteId, teamId))

        teamAthlete.jerseyNumber = jerseyNumber
        return teamRepository.save(team)
    }

    @Transactional
    fun assignCoaches(teamId: UUID, coachIds: List<UUID>): Team {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))

        val coaches = resolveCoaches(coachIds)
        team.coaches = coaches.toMutableSet()
        return teamRepository.save(team)
    }

    /**
     * Ensures a default team exists for an activity.
     * Called when an athlete is assigned to an activity (enrollment assignment).
     * The default team is named after the activity's level.
     * Returns the default team (existing or newly created).
     */
    @Transactional
    fun getOrCreateDefaultTeam(activityId: UUID): Team {
        val activity = activityRepository.findByIdWithLevel(activityId)
            ?: throw NotFoundException(Messages.ACTIVITY_NOT_FOUND.format(activityId))

        val defaultName = activity.level.lowercase().replaceFirstChar { it.uppercase() }

        val existingTeams = teamRepository.findByActivityIdWithDetails(activityId)
        val defaultTeam = existingTeams.find { it.name == defaultName }

        if (defaultTeam != null) {
            return defaultTeam
        }

        // Create default team with the activity's full schedule and coach
        val team = Team(
            name = defaultName,
            activity = activity,
            coaches = listOfNotNull(activity.coach).toMutableSet(),
            schedule = null, // null = inherits activity schedule
        )
        val savedTeam = teamRepository.save(team)

        // Auto-create Google Calendar for calendar sports
        if (activity.sport in googleCalendarProperties.calendarSports) {
            val calendarSummary = "${activity.level} — ${activity.season}"
            val calendarId = googleCalendarService.createCalendar(calendarSummary)
            if (calendarId != null) {
                savedTeam.googleCalendarId = calendarId
                teamRepository.save(savedTeam)
                // Share with all configured editors
                googleCalendarEditorRepository.findAll().forEach { editor ->
                    googleCalendarService.shareWithWriter(calendarId, editor.email)
                }
            }
        }

        return savedTeam
    }

    /**
     * Assigns an athlete to the default team of an activity.
     * Creates the default team if it doesn't exist.
     */
    @Transactional
    fun assignAthleteToDefaultTeam(activityId: UUID, athleteId: UUID) {
        val defaultTeam = getOrCreateDefaultTeam(activityId)

        if (teamAthleteRepository.existsByIdTeamIdAndIdAthleteId(
                teamId = defaultTeam.id!!,
                athleteId = athleteId,
            )
        ) {
            return // Already in default team
        }

        val athlete = athleteRepository.findById(athleteId)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }

        val teamAthlete = TeamAthlete(
            id = TeamAthleteId(teamId = defaultTeam.id!!, athleteId = athleteId),
            team = defaultTeam,
            athlete = athlete,
            jerseyNumber = null,
        )
        defaultTeam.teamAthletes.add(teamAthlete)
        teamRepository.save(defaultTeam)
    }

    fun getTeamsByCoach(coachId: UUID, season: String?): List<MyTeamResponse> {
        val resolvedSeason = season ?: getActiveSeasonName()
        val teams = teamRepository.findByCoachIdAndSeason(coachId, resolvedSeason)

        // Batch-load competition data for the coach's teams in this season
        val teamIds = teams.mapNotNull { it.id }
        val competitions = teamIds.mapNotNull { teamId ->
            teamCompetitionRepository.findByTeamIdAndSeason(teamId, resolvedSeason)?.let { teamId to it }
        }.toMap()

        return teams.map { team ->
            team.toMyTeamResponse(competition = competitions[team.id])
        }
    }

    private fun getActiveSeasonName(): String {
        val activeSeason = seasonRepository.findByIsActiveTrue()
            .orElseThrow { NotFoundException(Messages.SEASON_NO_ACTIVE) }
        return activeSeason.name
    }

    private fun resolveCoaches(coachIds: List<UUID>?): List<pt.adcca.model.Coach> {
        if (coachIds.isNullOrEmpty()) return emptyList()
        return coachIds.map { id ->
            coachRepository.findById(id)
                .orElseThrow { NotFoundException(Messages.COACH_NOT_FOUND.format(id)) }
        }
    }

    private fun ScheduleSlotRequest.toScheduleSlot(): ScheduleSlot {
        return ScheduleSlot(
            weekday = Weekday.valueOf(this.weekday),
            startTime = this.startTime,
            endTime = this.endTime,
        )
    }
}
