package pt.adcca.service

import java.time.Clock
import java.time.Duration
import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AttendanceRowRequest
import pt.adcca.controller.dto.AttendanceRowResponse
import pt.adcca.controller.dto.AttendanceSheetResponse
import pt.adcca.controller.dto.AttendanceSummaryResponse
import pt.adcca.controller.dto.GuestCandidateResponse
import pt.adcca.controller.dto.SaveAttendanceRequest
import pt.adcca.controller.dto.WellnessDto
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Athlete
import pt.adcca.model.SessionAttendance
import pt.adcca.model.Team
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.AttendanceStatus
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository

/** Who came to a training session, with effort and wellness. */
@Service
@Suppress("TooManyFunctions")
class AttendanceService(
    private val coachTeamAccess: CoachTeamAccess,
    private val teamRepository: TeamRepository,
    private val eventRepository: TeamEventRepository,
    private val attendanceRepository: SessionAttendanceRepository,
    private val athleteRepository: AthleteRepository,
    private val injuryService: InjuryService,
    private val enrollmentRepository: EnrollmentRepository,
    private val squadService: CoachSquadService,
    private val documentService: DocumentService,
    private val clock: Clock,
) {

    @Transactional(readOnly = true)
    fun sheet(teamId: UUID, eventId: UUID, coachId: UUID): AttendanceSheetResponse {
        val team = accessibleTeam(teamId, coachId, TeamAccess.READ)
        return toSheet(team, trainingOf(teamId, eventId))
    }

    /** The sheet as the admin sees it, who coaches no team. */
    @Transactional(readOnly = true)
    fun sheetAsAdmin(teamId: UUID, eventId: UUID): AttendanceSheetResponse =
        toSheet(team(teamId), trainingOf(teamId, eventId))

    /** Asks this training's players the wellness questions, or stops asking. */
    @Transactional
    fun setWellness(teamId: UUID, eventId: UUID, coachId: UUID, enabled: Boolean): AttendanceSheetResponse {
        val team = accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val event = trainingOf(teamId, eventId)
        event.wellness = enabled
        event.automatic = false
        eventRepository.save(event)
        return toSheet(team, event)
    }

    /** Replaces the sheet with the rows sent. */
    @Transactional
    fun save(teamId: UUID, eventId: UUID, coachId: UUID, request: SaveAttendanceRequest): AttendanceSheetResponse {
        val team = accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val event = trainingOf(teamId, eventId)
        if (!TeamFeatures.of(team).full) requireOpen(event)
        return replaceRows(team, event, coachId, request)
    }

    /** The admin fills in or corrects any team's sheet, from the day of the training on. */
    @Transactional
    fun saveAsAdmin(teamId: UUID, eventId: UUID, request: SaveAttendanceRequest): AttendanceSheetResponse {
        val team = team(teamId)
        val event = trainingOf(teamId, eventId)
        requireOpen(event)
        return replaceRows(team, event, null, request)
    }

    /** [coachId] is who saved it; null for the admin. */
    private fun replaceRows(
        team: Team,
        event: TeamEvent,
        coachId: UUID?,
        request: SaveAttendanceRequest,
    ): AttendanceSheetResponse {
        val rows = request.rows.orEmpty()
        if (rows.size > MAX_ROWS) throw BadRequestException(Messages.ATTENDANCE_TOO_MANY)

        val squadIds = squadService.activeSquad(team).map { it.athlete.id!! }.toSet()
        val athleteIds = rows.mapNotNull { it.athleteId }
        if (athleteIds.size != athleteIds.toSet().size) throw BadRequestException(Messages.ATTENDANCE_DUPLICATE)
        // A guest is a player of the same sport this season (a younger one training up, say), never
        // any athlete id a coach happens to send: the sheet shows names and birth years.
        val known = athleteRepository.findAllById(athleteIds).mapNotNull { it.id }
            .filter { it in squadIds || playsSportThisSeason(it, team) }
            .toSet()
        val wellnessOn = event.wellness

        val sessionMinutes = Duration.between(event.startsAt, event.endsAt).toMinutes().toInt()
        val entities = rows.map {
            toEntity(event.id!!, it, squadIds, known, wellnessOn, sessionMinutes, coachId)
        }
        attendanceRepository.deleteByEventId(event.id!!)
        attendanceRepository.flush()
        attendanceRepository.saveAll(entities)
        attendanceRepository.flush()
        return toSheet(team, event)
    }

    /** Club athletes of the team's sport who could join this training as guests. */
    @Transactional(readOnly = true)
    fun guestCandidates(teamId: UUID, coachId: UUID, query: String?): List<GuestCandidateResponse> =
        candidatesFor(accessibleTeam(teamId, coachId, TeamAccess.WRITE), query)

    @Transactional(readOnly = true)
    fun guestCandidatesAsAdmin(teamId: UUID, query: String?): List<GuestCandidateResponse> =
        candidatesFor(team(teamId), query)

    private fun candidatesFor(team: Team, query: String?): List<GuestCandidateResponse> {
        val squadIds = squadService.activeSquad(team).map { it.athlete.id!! }.toSet()
        val q = query?.trim().orEmpty().lowercase()
        return enrollmentRepository.findActiveBySeasonAndSport(team.activity.season, team.activity.sport)
            .map { it.athlete }
            .distinctBy { it.id }
            .filter { it.id !in squadIds && (q.isEmpty() || it.name.lowercase().contains(q)) }
            .sortedBy { it.name.lowercase() }
            .take(MAX_CANDIDATES)
            .map { GuestCandidateResponse(it.id!!, it.name, it.birthDate.year) }
    }

    /** Attendance per squad athlete over the sessions with attendance recorded. */
    @Transactional(readOnly = true)
    fun summary(teamId: UUID, coachId: UUID): List<AttendanceSummaryResponse> {
        val team = accessibleTeam(teamId, coachId, TeamAccess.READ)
        val squadIds = squadService.activeSquad(team).map { it.athlete.id!! }
        val trainings = eventRepository.findByTeamIdAndTypeOrderByStartsAt(teamId, TeamEventType.TRAINING)
        val rows = attendanceRepository.findByEventIdIn(trainings.mapNotNull { it.id }).groupBy { it.eventId }
        return AttendanceRules.summary(rows, squadIds).map { (athleteId, counts) ->
            AttendanceSummaryResponse(
                athleteId,
                counts.first,
                counts.second,
                AttendanceRules.percent(counts.first, counts.second),
            )
        }
    }

    private fun toEntity(
        eventId: UUID,
        row: AttendanceRowRequest,
        squadIds: Set<UUID>,
        known: Set<UUID>,
        wellnessOn: Boolean,
        sessionMinutes: Int,
        coachId: UUID?,
    ): SessionAttendance {
        val sent = row.status ?: throw BadRequestException(Messages.ATTENDANCE_ROW_INVALID)
        // Someone who came has nothing to explain; otherwise the reason says how the absence counts.
        val reason = row.absenceReason.takeIf { !sent.trained }
        val status = reason?.status ?: sent
        val trial = row.trialName?.trim()?.ifEmpty { null }
        checkWho(row, trial, squadIds, known)
        val rpe = if (status.trained && trial == null) row.rpe else null
        if (rpe != null && rpe !in 0..AttendanceRules.MAX_RPE) throw BadRequestException(Messages.ATTENDANCE_RPE)
        val wellness = if (wellnessOn && status.trained && trial == null) row.wellness else null
        validateWellness(wellness)
        val minutes = row.minutes.takeIf { status == AttendanceStatus.LATE }
        if (minutes != null && minutes !in 0..sessionMinutes) throw BadRequestException(Messages.ATTENDANCE_MINUTES)
        return SessionAttendance(
            eventId = eventId,
            athleteId = row.athleteId,
            trialName = trial,
            guest = row.guest == true && row.athleteId != null,
            status = status,
            note = row.note?.trim()?.ifEmpty { null },
            absenceReason = reason,
            rpe = rpe,
            minutes = minutes,
            sleep = wellness?.sleep,
            fatigue = wellness?.fatigue,
            stress = wellness?.stress,
            soreness = wellness?.soreness,
            updatedBy = coachId,
        )
    }

    /** A row is an athlete (in the squad, or a guest) or a trial child's name, never both. */
    private fun checkWho(row: AttendanceRowRequest, trial: String?, squadIds: Set<UUID>, known: Set<UUID>) {
        if ((row.athleteId == null) == (trial == null)) throw BadRequestException(Messages.ATTENDANCE_ROW_INVALID)
        val athleteId = row.athleteId ?: return
        if (athleteId !in known) throw NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId))
        if (row.guest != true && athleteId !in squadIds) throw BadRequestException(Messages.ATTENDANCE_NOT_IN_SQUAD)
    }

    private fun playsSportThisSeason(athleteId: UUID, team: pt.adcca.model.Team): Boolean =
        enrollmentRepository.findActiveOrWaitlistedByAthleteIdAndSeason(athleteId, team.activity.season)
            .any { it.activity.sport == team.activity.sport }

    private fun validateWellness(w: WellnessDto?) {
        if (w == null) return
        val values = listOf(w.sleep, w.fatigue, w.stress, w.soreness)
        if (values.any { it == null || it !in AttendanceRules.MIN_WELLNESS..AttendanceRules.MAX_WELLNESS }) {
            throw BadRequestException(Messages.ATTENDANCE_WELLNESS)
        }
    }

    private fun toSheet(team: Team, event: TeamEvent): AttendanceSheetResponse {
        val minutes = Duration.between(event.startsAt, event.endsAt).toMinutes().toInt()
        val saved = attendanceRepository.findByEventId(event.id!!)
        val squad = squadService.activeSquad(team)
        val athleteIds = squad.map { it.athlete.id!! } + saved.filter { it.guest }.mapNotNull { it.athleteId }
        // The simple sheet only asks who came: injuries are kept by the sports with the whole portal.
        val injured = if (TeamFeatures.of(team).full) injuryService.outOfTraining(athleteIds) else emptySet()
        val photos = documentService.getPhotoUrls(EntityType.ATHLETE, athleteIds)
        val savedByAthlete = saved.filter { it.athleteId != null }.associateBy { it.athleteId!! }
        val guestAthletes = athleteRepository.findAllById(saved.filter { it.guest }.mapNotNull { it.athleteId })
            .associateBy { it.id!! }

        val squadRows = squad.sortedWith(compareBy(nullsLast()) { it.jerseyNumber }).map { member ->
            val entry = savedByAthlete[member.athlete.id]
            row(member.athlete, member.jerseyNumber, entry, false, injured, minutes)
                .copy(photoUrl = photos[member.athlete.id])
        }
        val guestRows = saved.filter { it.guest }.mapNotNull { entry ->
            guestAthletes[entry.athleteId]?.let {
                row(it, null, entry, true, injured, minutes).copy(photoUrl = photos[it.id])
            }
        }
        val trialRows = saved.filter { it.athleteId == null }.map { entry ->
            AttendanceRowResponse(
                null, entry.trialName.orEmpty(), null, null,
                guest = false,
                trial = true,
                status = entry.status,
                saved = true,
                injured = false,
                note = entry.note,
                rpe = null,
                minutes = null,
                loadAu = null,
                wellness = null,
                absenceReason = entry.absenceReason,
            )
        }
        return AttendanceSheetResponse(
            eventId = event.id!!,
            startsAt = event.startsAt,
            endsAt = event.endsAt,
            utNumber = CalendarRules.utNumbers(
                eventRepository.findByTeamIdAndTypeOrderByStartsAt(team.id!!, TeamEventType.TRAINING),
            )[event.id],
            durationMinutes = minutes,
            wellnessEnabled = event.wellness,
            recorded = saved.isNotEmpty(),
            rows = squadRows + guestRows + trialRows,
        )
    }

    private fun row(
        athlete: Athlete,
        jersey: Int?,
        saved: SessionAttendance?,
        guest: Boolean,
        injured: Set<UUID>,
        minutes: Int,
    ): AttendanceRowResponse {
        val isInjured = athlete.id in injured
        val rpe = saved?.rpe
        val wellness = saved?.takeIf { it.sleep != null }?.let {
            WellnessDto(
                it.sleep,
                it.fatigue,
                it.stress,
                it.soreness,
            )
        }
        return AttendanceRowResponse(
            athleteId = athlete.id,
            name = athlete.name,
            jerseyNumber = jersey,
            birthYear = athlete.birthDate.year,
            guest = guest,
            trial = false,
            status = saved?.status ?: if (isInjured) AttendanceStatus.INJURED else AttendanceStatus.PRESENT,
            saved = saved != null,
            injured = isInjured,
            note = saved?.note,
            rpe = rpe,
            minutes = saved?.minutes,
            loadAu = AttendanceRules.load(rpe, saved?.minutes ?: minutes),
            wellness = wellness,
            absenceReason = saved?.absenceReason,
        )
    }

    /** The simple sheet starts with everyone present, so it opens on the day itself, not before. */
    private fun requireOpen(event: TeamEvent) {
        val day = LocalDate.ofInstant(event.startsAt, CalendarRules.LISBON)
        if (day.isAfter(LocalDate.now(clock))) {
            throw BadRequestException(Messages.ATTENDANCE_NOT_YET)
        }
    }

    private fun trainingOf(teamId: UUID, eventId: UUID): TeamEvent {
        val event = eventRepository.findById(eventId).orElseThrow { NotFoundException(Messages.EVENT_NOT_FOUND) }
        if (event.teamId != teamId) throw NotFoundException(Messages.EVENT_NOT_FOUND)
        if (event.type != TeamEventType.TRAINING) throw BadRequestException(Messages.ATTENDANCE_ONLY_TRAINING)
        return event
    }

    private fun accessibleTeam(teamId: UUID, coachId: UUID, access: TeamAccess): Team {
        val team = team(teamId)
        coachTeamAccess.require(team, coachId, access)
        return team
    }

    private fun team(teamId: UUID): Team = teamRepository.findByIdWithDetails(teamId)
        ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))

    private companion object {
        const val MAX_ROWS = 80
        const val MAX_CANDIDATES = 20
    }
}
