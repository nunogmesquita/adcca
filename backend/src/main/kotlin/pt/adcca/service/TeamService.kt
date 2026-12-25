package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AvailableAthleteResponse
import pt.adcca.controller.dto.MyTeamResponse
import pt.adcca.controller.dto.ScheduleSlotRequest
import pt.adcca.controller.dto.toMyTeamResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.ScheduleSlot
import pt.adcca.model.Team
import pt.adcca.model.enums.CompetitionKind
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId
import pt.adcca.model.TeamStaffFunction
import pt.adcca.model.TeamStaffFunctionId
import pt.adcca.model.enums.PlayerPosition
import pt.adcca.model.enums.StaffFunction
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.Weekday
import pt.adcca.repository.ActivityRepository
import pt.adcca.service.gallery.GalleryService
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.GalleryAlbumRepository
import pt.adcca.repository.TeamAthleteRepository
import pt.adcca.repository.TeamCompetitionRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.CoachStaffRoleRepository
import pt.adcca.repository.TeamStaffFunctionRepository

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
    private val teamStaffFunctionRepository: TeamStaffFunctionRepository,
    private val coachStaffRoleRepository: CoachStaffRoleRepository,
    private val galleryAlbumRepository: GalleryAlbumRepository,
    private val galleryService: GalleryService,
    private val automaticTrainings: AutomaticTrainingsService,
    private val documentService: DocumentService,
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
        whatsappGroupLink: String? = null,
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
            whatsappGroupLink = HttpsLinks.optionalWhatsAppGroup(whatsappGroupLink),
        )
        return giveNewStaffAFunction(teamRepository.save(team)).also(automaticTrainings::sync)
    }

    @Transactional
    fun updateTeam(
        id: UUID,
        name: String,
        coachIds: List<UUID>?,
        schedule: List<ScheduleSlotRequest>? = null,
        whatsappGroupLink: String? = null,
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
        team.whatsappGroupLink = HttpsLinks.optionalWhatsAppGroup(whatsappGroupLink)
        syncCoaches(team, coaches)
        val newSchedule = schedule?.map { it.toScheduleSlot() }
        val rescheduled = newSchedule != team.schedule
        team.schedule = newSchedule
        return giveNewStaffAFunction(teamRepository.save(team))
            .also { if (rescheduled) automaticTrainings.sync(it) }
    }

    @Transactional
    fun deleteTeam(id: UUID) {
        val team = teamRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.TEAM_NOT_FOUND.format(id)) }
        // Albums shared with other teams stay with them; the ones only this team had go, files included.
        galleryAlbumRepository.findByTeamId(id).forEach { album ->
            if (album.teams.size == 1) {
                galleryService.deleteWithFiles(album)
            } else {
                album.teams.removeIf { it.id == id }
                galleryAlbumRepository.save(album)
            }
        }
        documentService.deleteAllOf(EntityType.CERTIFICATION, id)
        teamRepository.delete(team)
    }

    @Transactional
    fun addAthletes(teamId: UUID, athleteIds: List<UUID>, jerseyNumbers: Map<UUID, Int?>? = null): Team {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))

        if (jerseyNumbers.orEmpty().values.any { it != null }) {
            requireSportUses(team.activity.sport, jerseyNumbers = true)
        }
        val newIds = athleteIds.filterNot {
            teamAthleteRepository.existsByIdTeamIdAndIdAthleteId(teamId = teamId, athleteId = it)
        } // already assigned athletes are skipped
        val athletes = newIds.map { id ->
            athleteRepository.findById(id).orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(id)) }
        }
        requireEligible(enrollmentRepository, team, athletes)

        for (athlete in athletes) {
            val athleteId = athlete.id!!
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
        if (!removed) throw notMember(athleteRepository, team, athleteId)

        teamRepository.save(team)
    }

    /**
     * Moves an athlete from one team to another in one step: if the new team refuses them, they stay
     * where they were instead of ending up on neither.
     */
    @Transactional
    fun moveAthlete(fromTeamId: UUID, toTeamId: UUID, athleteId: UUID): Team {
        removeAthlete(fromTeamId, athleteId)
        return addAthletes(toTeamId, listOf(athleteId))
    }

    /**
     * Sets a player's number and position on the team; null clears either. Numbers are unique per
     * team. With [editPosition] false (the admin path) the position is left as the coach set it.
     * A number or position the team's sport doesn't use is refused.
     */
    @Transactional
    fun updateRosterEntry(
        teamId: UUID,
        athleteId: UUID,
        jerseyNumber: Int?,
        position: PlayerPosition?,
        editPosition: Boolean = true,
    ): Team {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        requireSportUses(team.activity.sport, jerseyNumber != null)
        if (editPosition && position != null && position !in TeamFeatures.of(team).positions) {
            throw BadRequestException(
                Messages.ROSTER_POSITION_NOT_USED.format(team.activity.sport, team.activity.level),
            )
        }

        val entry = team.teamAthletes.find { it.id.athleteId == athleteId }
            ?: throw notMember(athleteRepository, team, athleteId)

        if (jerseyNumber != null && team.teamAthletes.any { it !== entry && it.jerseyNumber == jerseyNumber }) {
            throw ConflictException(Messages.JERSEY_NUMBER_TAKEN.format(jerseyNumber))
        }

        entry.jerseyNumber = jerseyNumber
        if (editPosition) entry.position = position
        return teamRepository.save(team)
    }

    @Transactional
    fun assignCoaches(teamId: UUID, coachIds: List<UUID>): Team {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))

        syncCoaches(team, resolveCoaches(coachIds))
        return giveNewStaffAFunction(teamRepository.save(team))
    }

    /**
     * People added by an admin start as assistant coach, so nobody is listed without a function. A
     * STAFF person starts with their first role instead, as they can only hold their roles.
     */
    private fun giveNewStaffAFunction(team: Team): Team {
        teamRepository.flush() // the memberships must exist before the functions that reference them
        val withFunctions = teamStaffFunctionRepository.findByIdTeamId(team.id!!).map { it.id.coachId }.toSet()
        val without = team.coaches.filter { it.id !in withFunctions }
        val roles = coachStaffRoleRepository.findByIdCoachIdIn(without.mapNotNull { it.id })
            .groupBy { it.id.coachId }
        without.forEach {
            val role = roles[it.id].orEmpty().minByOrNull { r -> r.id.role.ordinal }
            teamStaffFunctionRepository.save(
                TeamStaffFunction(
                    TeamStaffFunctionId(team.id!!, it.id!!, role?.id?.role ?: StaffFunction.TREINADOR_ADJUNTO),
                    label = role?.label,
                ),
            )
        }
        return team
    }

    /**
     * Makes the team's staff exactly [coaches], changing the set in place. Replacing the set would
     * make Hibernate delete and re-insert every membership, which also deletes each person's
     * functions (they hang off the membership row).
     */
    private fun syncCoaches(team: Team, coaches: List<pt.adcca.model.Coach>) {
        val wanted = coaches.toSet()
        team.coaches.retainAll(wanted)
        team.coaches.addAll(wanted)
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

        val defaultName = defaultTeamName(activity)

        val existingTeams = teamRepository.findByActivityIdWithDetails(activityId)
        val defaultTeam = existingTeams.find { it.name.equals(defaultName, ignoreCase = true) }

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
        return teamRepository.save(team).also(automaticTrainings::sync)
    }

    /**
     * Places a newly enrolled athlete in their activity's team when the choice is obvious: the
     * default team (created here for an activity with no teams yet), or the activity's only team.
     * When the activity has two or more teams and none is the default, the athlete is left
     * unplaced: the admin chooses the team, and the athlete shows as "por distribuir" until then.
     * Returns whether the athlete is in a team afterwards.
     */
    @Transactional
    fun assignAthleteToDefaultTeam(activityId: UUID, athleteId: UUID): Boolean {
        val activity = activityRepository.findByIdWithLevel(activityId)
            ?: throw NotFoundException(Messages.ACTIVITY_NOT_FOUND.format(activityId))
        val existingTeams = teamRepository.findByActivityIdWithDetails(activityId)
        val target = when {
            existingTeams.isEmpty() -> getOrCreateDefaultTeam(activityId)
            else -> existingTeams.find {
                it.name.equals(defaultTeamName(activity), ignoreCase = true)
            } ?: existingTeams.singleOrNull()
        } ?: return false

        if (teamAthleteRepository.existsByIdTeamIdAndIdAthleteId(teamId = target.id!!, athleteId = athleteId)) {
            return true
        }

        val athlete = athleteRepository.findById(athleteId)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }

        target.teamAthletes.add(
            TeamAthlete(
                id = TeamAthleteId(teamId = target.id!!, athleteId = athleteId),
                team = target,
                athlete = athlete,
                jerseyNumber = null,
            ),
        )
        teamRepository.save(target)
        return true
    }

    /**
     * The coach's own teams of the season, or with [others] the season's teams of the coach's sports run
     * by other coaches, which the coach reads only.
     */
    fun getTeamsByCoach(coachId: UUID, season: String?, others: Boolean = false): List<MyTeamResponse> {
        val resolvedSeason = season ?: getActiveSeasonName()
        val teams = when {
            !others -> teamRepository.findByCoachIdAndSeason(coachId, resolvedSeason)
            else -> teamRepository.findSportsEverCoachedBy(coachId).takeIf { it.isNotEmpty() }
                ?.let { teamRepository.findOthersBySeasonAndSportIn(coachId, resolvedSeason, it) }
                ?.sortedWith(compareBy({ it.activity.sport }, { it.name }))
                .orEmpty()
        }

        // The card shows the league's latest phase; cups are left out.
        val competitions = teamCompetitionRepository
            .findByTeamIdInAndSeasonOrderByCreatedAtAsc(teams.mapNotNull { it.id }, resolvedSeason)
            .filter { it.kind == CompetitionKind.LEAGUE }
            .associateBy { it.team.id }

        // The squad count excludes athletes with no active enrollment in the team's sport and season.
        val activeAthletes = teams.map { it.activity.sport }.distinct().associateWith { sport ->
            val athleteIds = teams.filter { it.activity.sport == sport }
                .flatMap { t -> t.teamAthletes.map { it.athlete.id!! } }
            if (athleteIds.isEmpty()) {
                emptySet()
            } else {
                enrollmentRepository.findActiveAthleteIdsBySeasonAndSport(athleteIds, resolvedSeason, sport).toSet()
            }
        }

        return teams.map { team ->
            val active = activeAthletes[team.activity.sport].orEmpty()
            val ids = team.teamAthletes.mapNotNull { it.athlete.id }.filter { it in active }
            team.toMyTeamResponse(competition = competitions[team.id], athleteIds = ids)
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
}

private fun ScheduleSlotRequest.toScheduleSlot(): ScheduleSlot = ScheduleSlot(
    weekday = Weekday.valueOf(this.weekday),
    startTime = this.startTime,
    endTime = this.endTime,
)

/**
 * Athletes join a team of an activity only with an ACTIVE enrollment in the same sport and season,
 * eligible for the activity or playing up, and not below the youngest birth year the team's
 * activity admits (playing up is fine, playing down is not). Every rejected athlete is listed in
 * the error.
 */
/** "Tomás Couto Cardoso já não está na equipa Petizes", by name rather than by id. */
private fun notMember(athleteRepository: AthleteRepository, team: Team, athleteId: UUID): NotFoundException {
    val name = athleteRepository.findById(athleteId).map { it.name }.orElse(athleteId.toString())
    return NotFoundException(Messages.TEAM_ATHLETE_NOT_MEMBER.format(name, team.name))
}

private fun requireEligible(enrollmentRepository: EnrollmentRepository, team: Team, athletes: List<Athlete>) {
    if (athletes.isEmpty()) return
    val activity = team.activity
    val enrolled = enrollmentRepository
        .findActiveAthleteIdsBySeasonAndSport(athletes.map { it.id!! }, activity.season, activity.sport)
        .toSet()
    val minYear = activity.birthYears.minOrNull()
    val problems = athletes.mapNotNull { athlete ->
        when {
            athlete.id !in enrolled ->
                Messages.TEAM_ATHLETE_NOT_ENROLLED.format(athlete.name, activity.sport)
            minYear != null && athlete.birthDate.year < minYear ->
                Messages.TEAM_ATHLETE_BEFORE_MIN_YEAR.format(athlete.name, athlete.birthDate.year, minYear)
            !ActivityEligibility.isEligible(athlete, activity) &&
                !ActivityEligibility.isPlayingUp(athlete, activity) ->
                Messages.ATHLETE_NOT_ELIGIBLE.format("${activity.sport} ${activity.level}")
            else -> null
        }
    }
    if (problems.isNotEmpty()) {
        throw BadRequestException(Messages.TEAM_ATHLETES_REJECTED.format(problems.joinToString("; ")))
    }
}

private fun requireSportUses(sport: String, jerseyNumbers: Boolean) {
    if (jerseyNumbers && !SportRules.hasJerseyNumbers(sport)) {
        throw BadRequestException(Messages.ROSTER_SPORT_NO_JERSEY_NUMBERS.format(sport))
    }
}

/** The default team of an activity is named after its level ("INFANTIS" -> "Infantis"). */
private fun defaultTeamName(activity: Activity): String = activity.level
