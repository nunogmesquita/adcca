package pt.adcca.service

import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.UUID
import org.springframework.dao.OptimisticLockingFailureException
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.BlackoutRequest
import pt.adcca.controller.dto.BlackoutResponse
import pt.adcca.controller.dto.GameDetailsResponse
import pt.adcca.controller.dto.GenerateTrainingsResponse
import pt.adcca.controller.dto.PeriodNoteResponse
import pt.adcca.controller.dto.SavePeriodNoteRequest
import pt.adcca.controller.dto.SaveSeasonSettingsRequest
import pt.adcca.controller.dto.TeamCalendarResponse
import pt.adcca.controller.dto.TeamEventRequest
import pt.adcca.controller.dto.TeamEventResponse
import pt.adcca.controller.dto.TeamSeasonSettingsResponse
import pt.adcca.controller.dto.toResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.PeriodNote
import pt.adcca.model.SeasonBlackout
import pt.adcca.model.Team
import pt.adcca.model.TeamEvent
import pt.adcca.model.TeamSeason
import pt.adcca.model.enums.BlackoutKind
import pt.adcca.model.enums.SeriesScope
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.PeriodNoteRepository
import pt.adcca.repository.SeasonBlackoutRepository
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.TeamSeasonRepository

/** A team's calendar of the season: events, the training period, blackouts and period notes. */
@Service
@Suppress("TooManyFunctions")
class TeamCalendarService(
    private val coachTeamAccess: CoachTeamAccess,
    private val teamRepository: TeamRepository,
    private val coachRepository: CoachRepository,
    private val seasonRepository: TeamSeasonRepository,
    private val eventRepository: TeamEventRepository,
    private val noteRepository: PeriodNoteRepository,
    private val blackoutRepository: SeasonBlackoutRepository,
    private val gameDetailsService: GameDetailsService,
    private val attendanceRepository: SessionAttendanceRepository,
) {

    @Transactional
    fun calendar(teamId: UUID, coachId: UUID, from: LocalDate, to: LocalDate): TeamCalendarResponse {
        val team = accessibleTeam(teamId, coachId, TeamAccess.READ)
        if (to.isBefore(from) || ChronoUnit.DAYS.between(from, to) > MAX_RANGE_DAYS) {
            throw BadRequestException(Messages.CALENDAR_RANGE.format(MAX_RANGE_DAYS))
        }
        val numbers = utNumbers(team)
        val events = eventRepository
            .findByTeamIdAndStartsAtGreaterThanEqualAndStartsAtLessThanOrderByStartsAt(
                teamId,
                startOf(from),
                startOf(to.plusDays(1)),
            )
            .let { found ->
                val games = gameDetailsService.responses(found.mapNotNull { it.id })
                val editors = editorNames(found)
                val trainings = found.filter { it.type == TeamEventType.TRAINING }.mapNotNull { it.id }
                val taken = if (trainings.isEmpty()) {
                    emptySet()
                } else {
                    attendanceRepository.findTakenEventIds(
                        trainings,
                    ).toSet()
                }
                found.map {
                    it.toResponse(
                        numbers[it.id],
                        games[it.id],
                        editors,
                    ).copy(attendanceTaken = it.id in taken)
                }
            }
        val blackouts = blackoutsOf(team).filter { !it.startDate.isAfter(to) && !it.endDate.isBefore(from) }
        return TeamCalendarResponse(
            settings = settings(team),
            events = events,
            blackouts = blackouts,
            notes = noteRepository.findByTeamId(teamId).map { PeriodNoteResponse(it.kind, it.periodKey, it.note) },
        )
    }

    @Transactional(readOnly = true)
    fun settings(teamId: UUID, coachId: UUID): TeamSeasonSettingsResponse = settings(
        accessibleTeam(teamId, coachId, TeamAccess.READ),
    )

    @Transactional
    fun saveSettings(teamId: UUID, coachId: UUID, request: SaveSeasonSettingsRequest): TeamSeasonSettingsResponse {
        val team = accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val (defaultStart, defaultEnd) = CalendarRules.trainingPeriodOf(team.activity.season, team.activity.startDate)
        val current = seasonRepository.findByTeamId(teamId)
        val start = request.trainingStart ?: current?.trainingStart ?: defaultStart
        val end = request.trainingEnd ?: current?.trainingEnd ?: defaultEnd
        if (end.isBefore(start) || ChronoUnit.DAYS.between(start, end) > MAX_RANGE_DAYS) {
            throw BadRequestException(Messages.TRAINING_PERIOD.format(MAX_RANGE_DAYS))
        }
        val saved = current ?: TeamSeason(teamId, start, end)
        saved.trainingStart = start
        saved.trainingEnd = end
        seasonRepository.save(saved)
        return settings(team)
    }

    /**
     * Creates the trainings the schedule gives over the training period, skipping the team's own
     * pauses and trainings already there. National holidays keep their trainings: the coach
     * decides whether to cancel, move or keep each one. Safe to run again: it only adds what is
     * missing.
     */
    @Transactional
    fun generateTrainings(teamId: UUID, coachId: UUID): GenerateTrainingsResponse {
        val team = accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val schedule = team.schedule ?: team.activity.schedule
        if (schedule.isEmpty()) throw BadRequestException(Messages.TEAM_NO_SCHEDULE)
        val season = seasonRepository.findByTeamId(teamId) ?: run {
            val (start, end) = CalendarRules.trainingPeriodOf(team.activity.season, team.activity.startDate)
            seasonRepository.save(TeamSeason(teamId, start, end))
        }
        val pauses = blackoutsOf(team).filter { it.kind == BlackoutKind.TEAM }
        val planned = CalendarRules.plannedTrainings(season.trainingStart, season.trainingEnd, schedule) { day ->
            pauses.any { !day.isBefore(it.startDate) && !day.isAfter(it.endDate) }
        }
        val missing = planned.filter {
            !eventRepository.existsByTeamIdAndTypeAndStartsAt(teamId, TeamEventType.TRAINING, it.startsAt)
        }
        eventRepository.saveAll(
            missing.map {
                TeamEvent(
                    teamId = teamId,
                    type = TeamEventType.TRAINING,
                    startsAt = it.startsAt,
                    endsAt = it.endsAt,
                    location = team.activity.location,
                    createdBy = coachId,
                    updatedBy = coachId,
                )
            },
        )
        if (season.generatedAt == null) season.generatedAt = Instant.now()
        return GenerateTrainingsResponse(missing.size)
    }

    @Transactional
    fun createEvent(teamId: UUID, coachId: UUID, request: TeamEventRequest): TeamEventResponse =
        create(accessibleTeam(teamId, coachId, TeamAccess.WRITE), Editor.coach(coachId), request)

    @Transactional
    fun updateEvent(teamId: UUID, eventId: UUID, coachId: UUID, request: TeamEventRequest): TeamEventResponse =
        update(accessibleTeam(teamId, coachId, TeamAccess.WRITE), eventId, Editor.coach(coachId), request)

    /**
     * Cancelling an event deletes it; the trainings after it are renumbered. With FOLLOWING, the later
     * events of its weekly series go too.
     */
    @Transactional
    fun deleteEvent(teamId: UUID, eventId: UUID, coachId: UUID, scope: SeriesScope = SeriesScope.ONE) {
        accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val event = ownEvent(teamId, eventId)
        eventRepository.deleteAll(if (scope == SeriesScope.FOLLOWING) seriesFrom(event) else listOf(event))
    }

    /**
     * Deletes several of the team's events at once, all or none: one that is not the team's refuses
     * the whole request. The trainings left are renumbered.
     */
    @Transactional
    fun deleteEvents(teamId: UUID, ids: List<UUID>, coachId: UUID) {
        accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val wanted = ids.toSet()
        val events = eventRepository.findAllById(wanted).filter { it.teamId == teamId }
        if (events.size != wanted.size) throw NotFoundException(Messages.EVENT_NOT_FOUND)
        eventRepository.deleteAll(events)
    }

    /** The event and the later ones of its series; just the event when it has none. */
    private fun seriesFrom(event: TeamEvent): List<TeamEvent> {
        val series = event.seriesId ?: return listOf(event)
        return eventRepository.findBySeriesIdAndStartsAtGreaterThanEqualOrderByStartsAt(series, event.startsAt)
            .filter { it.teamId == event.teamId }
    }

    /** Refuses unless the coach may open the team and the event is the team's. */
    @Transactional(readOnly = true)
    fun requireEvent(teamId: UUID, eventId: UUID, coachId: UUID) {
        accessibleTeam(teamId, coachId, TeamAccess.READ)
        ownEvent(teamId, eventId)
    }

    /** An admin, who coaches no team, adds a game to any team. */
    @Transactional
    fun createAsAdmin(teamId: UUID, request: TeamEventRequest): TeamEventResponse =
        create(team(teamId), Editor.ADMIN, request)

    @Transactional
    fun updateAsAdmin(teamId: UUID, eventId: UUID, request: TeamEventRequest): TeamEventResponse =
        update(team(teamId), eventId, Editor.ADMIN, request)

    @Transactional
    fun deleteAsAdmin(teamId: UUID, eventId: UUID) {
        eventRepository.delete(ownEvent(teamId, eventId))
    }

    private fun create(team: Team, editor: Editor, request: TeamEventRequest): TeamEventResponse {
        val type = request.type ?: required()
        val start = request.startsAt ?: required()
        val end = endOf(type, start, request)
        val until = request.repeatWeeklyUntil?.takeIf { type != TeamEventType.GAME }
        val times = if (until == null) listOf(start to end) else weekly(start, end, until)
        if (type == TeamEventType.TRAINING) checkTrainings(team, emptySet(), times)
        val series = if (times.size > 1) UUID.randomUUID() else null
        val saved = times.map { (s, e) ->
            val event = TeamEvent(team.id!!, type, null, s, e, seriesId = series)
            event.createdBy = editor.coachId
            persist(team, event, editor, request, dateMoved = false)
        }
        return responses(team, saved).first()
    }

    /** The same Lisbon weekday and times every week from the start until the given day, inclusive. */
    private fun weekly(start: Instant, end: Instant, until: LocalDate): List<Pair<Instant, Instant>> {
        val from = start.atZone(CalendarRules.LISBON).toLocalDateTime()
        val to = end.atZone(CalendarRules.LISBON).toLocalDateTime()
        if (until.isBefore(from.toLocalDate()) || until.isAfter(from.toLocalDate().plusWeeks(MAX_REPEAT_WEEKS))) {
            throw BadRequestException(Messages.EVENT_REPEAT_UNTIL.format(MAX_REPEAT_WEEKS))
        }
        return generateSequence(0L) { it + 1 }
            .map { from.plusWeeks(it) to to.plusWeeks(it) }
            .takeWhile { (s, _) -> !s.toLocalDate().isAfter(until) }
            .map { (s, e) -> s.atZone(CalendarRules.LISBON).toInstant() to e.atZone(CalendarRules.LISBON).toInstant() }
            .toList()
    }

    private fun update(team: Team, eventId: UUID, editor: Editor, request: TeamEventRequest): TeamEventResponse {
        val event = ownEvent(team.id!!, eventId)
        if (event.version != request.version) throw stale(event)
        val type = request.type ?: required()
        val start = request.startsAt ?: required()
        val end = endOf(type, start, request)
        // A game never repeats: it leaves its series and changes alone.
        if (type == TeamEventType.GAME) event.seriesId = null
        val events = if (request.scope == SeriesScope.FOLLOWING) seriesFrom(event) else listOf(event)
        // Each later event keeps its own week: it moves by as many days as the one picked, to the new times.
        val shift = ChronoUnit.DAYS.between(lisbonDay(event.startsAt), lisbonDay(start))
        val startTime = start.atZone(CalendarRules.LISBON).toLocalTime()
        val length = Duration.between(start, end)
        val times = events.associate { e ->
            val s = if (e.id == event.id) {
                start
            } else {
                lisbonDay(e.startsAt).plusDays(shift).atTime(startTime).atZone(CalendarRules.LISBON).toInstant()
            }
            e.id!! to (s to if (e.id == event.id) end else s.plus(length))
        }
        // Checked before the events change, so the queries never flush them half-edited. Only a new
        // time is checked, so a UT left outside a period changed later can still be edited.
        val moving = events.map { it.id!! }.toSet()
        if (type == TeamEventType.TRAINING) {
            val retimed = events.map { it to times.getValue(it.id!!) }
                .filter { (e, t) -> type != e.type || t.first != e.startsAt || t.second != e.endsAt }
                .map { (_, t) -> t }
            checkTrainings(team, moving, retimed)
        }
        val laterRequest = changesOnly(event, request)
        val saved = events.map { e ->
            val (s, en) = times.getValue(e.id!!)
            val moved = lisbonDay(e.startsAt) != lisbonDay(s)
            e.type = type
            e.startsAt = s
            e.endsAt = en
            persist(team, e, editor, if (e.id == event.id) request else laterRequest(e), moved)
        }
        return responses(team, saved).first { it.id == event.id }
    }

    /**
     * What a later event of the series takes from [request]: only the title, place and notes changed
     * on [picked]; each one left as it was keeps the later event's own (say, its own notes).
     */
    private fun changesOnly(picked: TeamEvent, request: TeamEventRequest): (TeamEvent) -> TeamEventRequest {
        val title = request.title.orNullIfBlank()
        val location = request.location.orNullIfBlank()
        val notes = request.notes.orNullIfBlank()
        // Read now: the picked event is saved, with the new values, before the later ones.
        val before = Triple(picked.title, picked.location, picked.notes)
        return { later ->
            request.copy(
                title = if (title != before.first) title else later.title,
                location = if (location != before.second) location else later.location,
                notes = if (notes != before.third) notes else later.notes,
            )
        }
    }

    private fun String?.orNullIfBlank(): String? = this?.trim()?.ifEmpty { null }

    private fun lisbonDay(instant: Instant): LocalDate = instant.atZone(CalendarRules.LISBON).toLocalDate()

    @Transactional
    fun addBlackout(teamId: UUID, coachId: UUID, request: BlackoutRequest): BlackoutResponse {
        val team = accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val start = request.startDate!!
        val end = request.endDate!!
        if (end.isBefore(start)) throw BadRequestException(Messages.BLACKOUT_DATES)
        val blackout = SeasonBlackout(
            team.activity.season,
            teamId,
            BlackoutKind.TEAM,
            request.name!!.trim(),
            start,
            end,
        )
        return blackoutRepository.save(blackout).toResponse()
    }

    @Transactional
    fun removeBlackout(teamId: UUID, blackoutId: UUID, coachId: UUID) {
        accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val blackout = blackoutRepository.findById(
            blackoutId,
        ).orElseThrow { NotFoundException(Messages.BLACKOUT_NOT_FOUND) }
        if (blackout.teamId != teamId) throw NotFoundException(Messages.BLACKOUT_NOT_FOUND)
        blackoutRepository.delete(blackout)
    }

    /** Saves the objectives of a month; an empty note removes it. */
    @Transactional
    fun saveNote(teamId: UUID, coachId: UUID, request: SavePeriodNoteRequest) {
        accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val kind = request.kind ?: throw BadRequestException(Messages.NOTE_KEY_INVALID)
        val key = request.key.orEmpty()
        if (!MONTH_KEY.matches(key)) throw BadRequestException(Messages.NOTE_KEY_INVALID)
        val note = request.note.orEmpty().trim()
        val existing = noteRepository.findByTeamIdAndKindAndPeriodKey(teamId, kind, key)
        when {
            note.isEmpty() -> existing?.let { noteRepository.delete(it) }
            existing != null -> existing.note = note
            else -> noteRepository.save(PeriodNote(teamId, kind, key, note))
        }
    }

    /** Saves [event] and its game details, if any; the UT numbers are left to [responses]. */
    private fun persist(
        team: Team,
        event: TeamEvent,
        editor: Editor,
        request: TeamEventRequest,
        dateMoved: Boolean,
    ): Pair<TeamEvent, GameDetailsResponse?> {
        if (event.type == TeamEventType.GAME) {
            // A game's end follows from its sport, and an unknown time sits at noon.
            event.timeTbd = request.timeTbd ?: false
            event.startsAt = GameRules.startOf(event.startsAt, event.timeTbd)
            event.endsAt = event.startsAt.plus(GameRules.lengthOf(team.activity.sport))
        } else {
            event.timeTbd = false
        }
        if (!event.endsAt.isAfter(event.startsAt)) throw BadRequestException(Messages.EVENT_TIMES)
        event.title = request.title?.trim()?.ifEmpty { null }
        event.location = request.location?.trim()?.ifEmpty { null }
        event.notes = request.notes?.trim()?.ifEmpty { null }
        event.updatedBy = editor.coachId
        event.updatedByAdmin = editor.admin
        try {
            val saved = eventRepository.saveAndFlush(event)
            val game = if (saved.type == TeamEventType.GAME) {
                val setScores = TeamFeatures.of(team).setScores
                gameDetailsService.response(
                    gameDetailsService.upsert(team.id!!, saved.id!!, request.game, setScores, dateMoved),
                )
            } else {
                gameDetailsService.remove(saved.id!!)
                null
            }
            return saved to game
        } catch (e: OptimisticLockingFailureException) {
            throw ConflictException(Messages.EVENT_STALE_ANON).apply { initCause(e) }
        }
    }

    /** The saved events as answered, numbered once after all of them are in. */
    private fun responses(team: Team, saved: List<Pair<TeamEvent, GameDetailsResponse?>>): List<TeamEventResponse> {
        val numbers = utNumbers(team)
        val editors = editorNames(saved.map { it.first })
        return saved.map { (event, game) -> event.toResponse(numbers[event.id], game, editors) }
    }

    /** The name shown as who saved each event last: a coach's, or "Direção". */
    fun editorNames(events: Collection<TeamEvent>): Map<UUID, String> {
        val coaches = coachRepository.findAllById(events.mapNotNull { it.updatedBy }.toSet()).associateBy { it.id }
        return events.mapNotNull { e ->
            val name = if (e.updatedByAdmin) ADMIN_NAME else e.updatedBy?.let { coaches[it]?.name }
            name?.let { e.id!! to it }
        }.toMap()
    }

    private fun stale(event: TeamEvent): ConflictException {
        val who = editorNames(listOf(event))[event.id]
        return ConflictException(if (who != null) Messages.EVENT_STALE.format(who) else Messages.EVENT_STALE_ANON)
    }

    private fun ownEvent(teamId: UUID, eventId: UUID): TeamEvent {
        val event = eventRepository.findById(eventId).orElseThrow { NotFoundException(Messages.EVENT_NOT_FOUND) }
        if (event.teamId != teamId) throw NotFoundException(Messages.EVENT_NOT_FOUND)
        return event
    }

    /**
     * A training (UT) must fall inside the season's training period and not overlap another UT of
     * the team, so the numbering and the week's load stay true.
     */
    private fun checkTrainings(team: Team, skipped: Set<UUID>, times: List<Pair<Instant, Instant>>) {
        if (times.isEmpty()) return
        val season = settings(team)
        val outside = times.any { (start, _) ->
            val day = start.atZone(CalendarRules.LISBON).toLocalDate()
            day.isBefore(season.trainingStart) || day.isAfter(season.trainingEnd)
        }
        if (outside) {
            throw BadRequestException(
                Messages.TRAINING_OUTSIDE_SEASON.format(
                    DAY.format(season.trainingStart),
                    DAY.format(season.trainingEnd),
                ),
            )
        }
        // Loaded once for every time checked: a weekly series checks up to a year of weeks.
        val trainings = eventRepository.findByTeamIdAndTypeOrderByStartsAt(team.id!!, TeamEventType.TRAINING)
            .filter { it.id !in skipped }
        val clash = times.firstNotNullOfOrNull { (start, end) ->
            trainings.firstOrNull { it.startsAt.isBefore(end) && start.isBefore(it.endsAt) }
        } ?: return
        val number = utNumbers(team)[clash.id]
        val name = if (number != null) "UT $number" else DAY.format(clash.startsAt.atZone(CalendarRules.LISBON))
        throw BadRequestException(
            Messages.TRAINING_OVERLAP.format(
                name,
                HOUR.format(clash.startsAt.atZone(CalendarRules.LISBON)),
                HOUR.format(clash.endsAt.atZone(CalendarRules.LISBON)),
            ),
        )
    }

    /** Games work out their own end; every other event needs one. */
    private fun endOf(type: TeamEventType, start: Instant, request: TeamEventRequest): Instant =
        request.endsAt ?: if (type == TeamEventType.GAME) start else required()

    private fun required(): Nothing = throw BadRequestException(Messages.EVENT_REQUIRED)

    private fun settings(team: Team): TeamSeasonSettingsResponse {
        val (defaultStart, defaultEnd) = CalendarRules.trainingPeriodOf(team.activity.season, team.activity.startDate)
        val saved = seasonRepository.findByTeamId(team.id!!)
        return TeamSeasonSettingsResponse(
            trainingStart = saved?.trainingStart ?: defaultStart,
            trainingEnd = saved?.trainingEnd ?: defaultEnd,
            defaultStart = defaultStart,
            defaultEnd = defaultEnd,
            configured = saved != null,
            generatedAt = saved?.generatedAt,
        )
    }

    /** The national holidays of the team's season, then the days the team itself skips. */
    private fun blackoutsOf(team: Team): List<BlackoutResponse> =
        SeasonHolidays.of(team.activity.season) +
            blackoutRepository.findByTeamIdOrderByStartDate(team.id!!).map { it.toResponse() }

    /** Trainings are numbered (UT 1, UT 2...) for the sports that plan by them; the others just have sessions. */
    private fun utNumbers(team: Team): Map<UUID, Int> =
        if (TeamFeatures.of(team).full) {
            CalendarRules.utNumbers(
                eventRepository.findByTeamIdAndTypeOrderByStartsAt(team.id!!, TeamEventType.TRAINING),
            )
        } else {
            emptyMap()
        }

    private fun startOf(day: LocalDate): Instant = day.atStartOfDay(CalendarRules.LISBON).toInstant()

    private fun accessibleTeam(teamId: UUID, coachId: UUID, access: TeamAccess): Team {
        val team = team(teamId)
        coachTeamAccess.require(team, coachId, access)
        return team
    }

    private fun team(teamId: UUID): Team =
        teamRepository.findByIdWithDetails(teamId) ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))

    /** Who saves an event: a coach, or an admin, who has no coach record. */
    private data class Editor(val coachId: UUID?, val admin: Boolean) {
        companion object {
            val ADMIN = Editor(null, true)
            fun coach(id: UUID) = Editor(id, false)
        }
    }

    companion object {
        const val ADMIN_NAME = "Direção"
        private val DAY: DateTimeFormatter = DateTimeFormatter.ofPattern("dd/MM/yyyy")
        private val HOUR: DateTimeFormatter = DateTimeFormatter.ofPattern("HH:mm")

        fun TeamEvent.toResponse(
            utNumber: Int?,
            game: GameDetailsResponse? = null,
            editors: Map<UUID, String> = emptyMap(),
        ) = TeamEventResponse(
            id = id!!, type = type, title = title, startsAt = startsAt, endsAt = endsAt,
            location = location, notes = notes, version = version,
            utNumber = if (type == TeamEventType.TRAINING) utNumber else null,
            timeTbd = timeTbd,
            updatedByName = editors[id],
            game = game,
            seriesId = seriesId,
        )

        private const val MAX_RANGE_DAYS = 400L
        private const val MAX_REPEAT_WEEKS = 53L
        private val MONTH_KEY = Regex("^\\d{4}-(0[1-9]|1[0-2])$")
    }
}
