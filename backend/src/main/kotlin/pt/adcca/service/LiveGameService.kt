package pt.adcca.service

import java.time.Duration
import java.time.Instant
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.GameEventDto
import pt.adcca.controller.dto.LiveGameResponse
import pt.adcca.controller.dto.RecordingLockResponse
import pt.adcca.controller.dto.RefusedLineDto
import pt.adcca.controller.dto.SendGameEventsResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.GameDetails
import pt.adcca.model.GameEvent
import pt.adcca.model.GameEventDetails
import pt.adcca.model.GameRecordingLock
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.GameEventType
import pt.adcca.model.enums.LiveState
import pt.adcca.model.enums.ResultSource
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.CallUpRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.GameDetailsRepository
import pt.adcca.repository.GameEventRepository
import pt.adcca.repository.GameRecordingLockRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository

/** The live game: its log of events and who is recording it. */
@Service
@Suppress("TooManyFunctions")
class LiveGameService(
    private val coachTeamAccess: CoachTeamAccess,
    private val teamRepository: TeamRepository,
    private val eventRepository: TeamEventRepository,
    private val gameDetailsRepository: GameDetailsRepository,
    private val callUpRepository: CallUpRepository,
    private val gameEventRepository: GameEventRepository,
    private val lockRepository: GameRecordingLockRepository,
    private val coachRepository: CoachRepository,
    private val referencialService: ReferencialService,
) {

    @Transactional(readOnly = true)
    fun live(teamId: UUID, eventId: UUID, coachId: UUID, deviceId: String?): LiveGameResponse {
        accessibleTeam(teamId, coachId, TeamAccess.READ)
        val event = gameOf(teamId, eventId)
        return LiveGameResponse(
            events = gameEventRepository.findByEventIdOrderByHalfAscSecondAscSeqAsc(event.id!!).map { it.toDto() },
            lock = lockStatus(event.id!!, deviceId),
        )
    }

    /** Takes the recording lock; from a device that is still active only with [takeOver]. */
    @Transactional
    fun takeLock(
        teamId: UUID,
        eventId: UUID,
        coachId: UUID,
        deviceId: String?,
        takeOver: Boolean,
    ): RecordingLockResponse {
        accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val event = gameOf(teamId, eventId)
        val device = requireDevice(deviceId)
        val now = Instant.now()
        val existing = lockRepository.findByEventId(event.id!!)
        if (existing != null && isBlocked(existing, device, takeOver, now)) {
            throw ConflictException(Messages.LIVE_LOCK_HELD.format(holderName(existing)))
        }
        val lock = existing ?: GameRecordingLock(event.id!!, coachId, device, now, now)
        if (existing == null || existing.deviceId != device) lock.takenAt = now
        lock.coachId = coachId
        lock.deviceId = device
        lock.lastSeenAt = now
        lockRepository.save(lock)
        return lockStatus(event.id!!, device)
    }

    /** Another device that is still active holds the lock and nobody asked to take it over. */
    private fun isBlocked(lock: GameRecordingLock, device: String, takeOver: Boolean, now: Instant): Boolean {
        if (lock.deviceId == device || takeOver) return false
        return !isStale(lock, now)
    }

    @Transactional
    fun heartbeat(teamId: UUID, eventId: UUID, coachId: UUID, deviceId: String?): RecordingLockResponse {
        accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val event = gameOf(teamId, eventId)
        val device = requireDevice(deviceId)
        lockRepository.findByEventId(event.id!!)?.takeIf { it.deviceId == device }?.let {
            it.lastSeenAt = Instant.now()
            lockRepository.save(it)
        }
        return lockStatus(event.id!!, device)
    }

    @Transactional
    fun releaseLock(teamId: UUID, eventId: UUID, coachId: UUID, deviceId: String?) {
        accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val event = gameOf(teamId, eventId)
        val device = requireDevice(deviceId)
        lockRepository.findByEventId(event.id!!)?.takeIf { it.deviceId == device }?.let { lockRepository.delete(it) }
    }

    /**
     * Adds the lines the device sends; those it already sent are skipped. A line that is not valid
     * is refused on its own and reported, so one bad line cannot hold back the rest of a game.
     */
    @Transactional
    fun append(
        teamId: UUID,
        eventId: UUID,
        coachId: UUID,
        deviceId: String?,
        events: List<GameEventDto>,
    ): SendGameEventsResponse {
        accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val event = gameOf(teamId, eventId)
        val device = requireDevice(deviceId)
        requireHolder(event.id!!, device)
        if (events.size > MAX_BATCH) throw BadRequestException(Messages.LIVE_EVENT_INVALID.format("lote"))

        val context = ValidationContext.of(this, event.id!!)
        val known = gameEventRepository.findAllById(events.mapNotNull { it.id }).associateBy { it.id }
        val refused = mutableListOf<RefusedLineDto>()
        val fresh = events.mapNotNull { dto ->
            val id = dto.id ?: invalid("id")
            val existing = known[id]
            try {
                when {
                    existing == null -> build(dto, event.id!!, device, coachId, context)
                    existing.eventId != event.id -> invalid("id")
                    else -> null
                }
            } catch (e: BadRequestException) {
                refused += RefusedLineDto(id, e.message.orEmpty())
                null
            }
        }
        gameEventRepository.saveAll(fresh)
        syncResult(event.id!!)
        return SendGameEventsResponse(refused)
    }

    /**
     * Ends a game left running, from outside the live page: a FINISH line where the clock stopped, or
     * at the end of the half when it was still running. Refused while another device is recording;
     * a game already ended is left as it is.
     */
    @Transactional
    fun finish(teamId: UUID, eventId: UUID, coachId: UUID) {
        accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val event = gameOf(teamId, eventId)
        val id = event.id!!
        requireHolderOrFree(id, FINISH_DEVICE)
        val log = gameEventRepository.findByEventIdOrderByHalfAscSecondAscSeqAsc(id)
        if (log.none { it.type == GameEventType.KICKOFF }) throw BadRequestException(Messages.LIVE_NOT_STARTED)
        if (log.any { it.type == GameEventType.FINISH }) return
        val last = log.last()
        val halfMinutes = gameDetailsRepository.findByEventId(id)?.halfMinutes ?: DEFAULT_HALF_MINUTES
        val halfEnd = halfMinutes * SECONDS_PER_MINUTE
        val running = last.type == GameEventType.KICKOFF || last.type == GameEventType.RESUME
        val ran = Duration.between(last.recordedAt, Instant.now()).seconds.toInt().coerceAtLeast(0)
        val second = if (running) minOf(last.second + ran, maxOf(halfEnd, last.second)) else last.second
        gameEventRepository.save(
            GameEvent(
                id = UUID.randomUUID(),
                eventId = id,
                half = last.half,
                second = second,
                seq = last.seq + 1,
                type = GameEventType.FINISH,
                details = GameEventDetails(),
                recordedAt = Instant.now(),
                deviceId = FINISH_DEVICE,
                createdBy = coachId,
            ),
        )
        lockRepository.findByEventId(id)?.let { lockRepository.delete(it) }
        syncResult(id)
    }

    /** Corrects one line, or adds it (after the game, or during it from the recording device). */
    @Transactional
    fun correct(teamId: UUID, eventId: UUID, coachId: UUID, deviceId: String?, lineId: UUID, dto: GameEventDto) {
        accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val event = gameOf(teamId, eventId)
        val device = requireDevice(deviceId)
        requireHolderOrFree(event.id!!, device)
        val rebuilt = build(dto.copy(id = lineId), event.id!!, device, coachId, ValidationContext.of(this, event.id!!))
        // A line not there yet is added: after the game a goal can be put in without taking the recorder.
        val line = gameEventRepository.findByIdAndEventId(lineId, event.id!!)
        if (line == null) {
            if (gameEventRepository.existsById(lineId)) throw NotFoundException(Messages.LIVE_EVENT_NOT_FOUND)
            gameEventRepository.save(rebuilt)
            syncResult(event.id!!)
            return
        }
        line.half = rebuilt.half
        line.second = rebuilt.second
        line.team = rebuilt.team
        line.type = rebuilt.type
        line.outcome = rebuilt.outcome
        line.athleteId = rebuilt.athleteId
        line.athleteInId = rebuilt.athleteInId
        line.details = rebuilt.details
        gameEventRepository.save(line)
        syncResult(event.id!!)
    }

    @Transactional
    fun remove(teamId: UUID, eventId: UUID, coachId: UUID, deviceId: String?, lineId: UUID) {
        accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val event = gameOf(teamId, eventId)
        requireHolderOrFree(event.id!!, requireDevice(deviceId))
        val line = gameEventRepository.findByIdAndEventId(lineId, event.id!!)
            ?: throw NotFoundException(Messages.LIVE_EVENT_NOT_FOUND)
        gameEventRepository.delete(line)
        syncResult(event.id!!)
    }

    /** Starts the game's log again from nothing: the clock, the five and every event. Only the recording device. */
    @Transactional
    fun reset(teamId: UUID, eventId: UUID, coachId: UUID, deviceId: String?) {
        accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val event = gameOf(teamId, eventId)
        requireHolderOrFree(event.id!!, requireDevice(deviceId))
        gameEventRepository.deleteAll(gameEventRepository.findByEventIdOrderByHalfAscSecondAscSeqAsc(event.id!!))
        syncResult(event.id!!)
    }

    /**
     * Settles which result the game keeps when the typed one and the live record differ: [ResultSource.LIVE]
     * hands the result to the live record, [ResultSource.TYPED] keeps the typed one.
     */
    @Transactional
    fun chooseResult(teamId: UUID, eventId: UUID, coachId: UUID, source: ResultSource) {
        accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val event = gameOf(teamId, eventId)
        val details = gameDetailsRepository.findByEventId(event.id!!)
            ?: throw NotFoundException(Messages.EVENT_NOT_FOUND)
        if (source == ResultSource.TYPED && details.goalsFor == null) return
        details.resultSource = source
        gameDetailsRepository.save(details)
        syncResult(event.id!!)
    }

    /**
     * Writes the live record into the game: how far it has got and, unless the result was typed by hand,
     * the score, goal by goal. A record started again from nothing takes its score away.
     */
    private fun syncResult(eventId: UUID) {
        val details = gameDetailsRepository.findByEventId(eventId) ?: return
        val log = gameEventRepository.findByEventIdOrderByHalfAscSecondAscSeqAsc(eventId)
        details.liveState = when {
            log.any { it.type == GameEventType.FINISH } -> LiveState.FINISHED
            log.any { it.type == GameEventType.KICKOFF } -> LiveState.IN_PROGRESS
            else -> LiveState.NONE
        }
        if (details.resultSource != ResultSource.TYPED) {
            if (details.liveState == LiveState.NONE) {
                if (details.resultSource == ResultSource.LIVE) {
                    details.goalsFor = null
                    details.goalsAgainst = null
                    details.resultSource = null
                }
            } else {
                val goals = log.filter { it.type == GameEventType.GOAL }
                details.goalsFor = goals.count { it.team == US }
                details.goalsAgainst = goals.count { it.team == THEM }
                details.resultSource = ResultSource.LIVE
            }
        }
        gameDetailsRepository.save(details)
    }

    /** What a line may refer to: whether players are recorded, and who is called up. */
    private data class ValidationContext(
        val recordPlayers: Boolean,
        val calledUp: Set<UUID>,
        val tactics: List<String>,
    ) {
        companion object {
            fun of(service: LiveGameService, eventId: UUID): ValidationContext {
                val details: GameDetails? = service.gameDetailsRepository.findByEventId(eventId)
                val called = service.callUpRepository.findByEventId(
                    eventId,
                )?.players.orEmpty().map { it.athleteId }.toSet()
                return ValidationContext(
                    details?.recordPlayers ?: true,
                    called,
                    service.teamRepository.findById(
                        service.eventRepository.findById(eventId).orElseThrow().teamId,
                    ).orElseThrow().tactics,
                )
            }
        }
    }

    private fun build(
        dto: GameEventDto,
        eventId: UUID,
        device: String,
        coachId: UUID,
        ctx: ValidationContext,
    ): GameEvent {
        val id = dto.id ?: invalid("id")
        val type = dto.type ?: invalid("tipo")
        val half = dto.half?.takeIf { it == 1 || it == 2 } ?: invalid("parte")
        val second = dto.second?.takeIf { it in 0..MAX_SECOND } ?: invalid("segundo")
        val team = checkTeam(type, dto.team)
        val outcome = checkOutcome(type, dto.outcome)
        checkPlayers(type, dto, ctx, outcome)
        val details = dto.details ?: GameEventDetails()
        checkDetails(type, details, ctx)
        return GameEvent(
            id = id,
            eventId = eventId,
            half = half,
            second = second,
            seq = dto.seq ?: 0,
            team = team,
            type = type,
            outcome = outcome,
            athleteId = dto.athleteId,
            athleteInId = dto.athleteInId,
            details = details,
            recordedAt = dto.recordedAt ?: Instant.now(),
            deviceId = device,
            createdBy = coachId,
        )
    }

    private fun checkTeam(type: GameEventType, team: String?): String? {
        if (!type.hasTeam) return null
        return team?.takeIf { it == "US" || it == "THEM" } ?: invalid("equipa")
    }

    private fun checkOutcome(type: GameEventType, outcome: String?): String? {
        val allowed = type.outcomes()
        if (allowed.isEmpty()) return if (outcome == null) null else invalid("resultado")
        if (outcome == null && type.outcomeCanWait) return null
        return outcome?.takeIf { it in allowed } ?: invalid("resultado")
    }

    private fun checkPlayers(type: GameEventType, dto: GameEventDto, ctx: ValidationContext, outcome: String?) {
        val tracksPlayers = type in PLAYER_LINEUP_TYPES
        if (tracksPlayers && !ctx.recordPlayers) invalid("jogadores")
        val named = listOfNotNull(dto.athleteId, dto.athleteInId)
        if (!ctx.recordPlayers && named.isNotEmpty()) invalid("jogadores")
        if (named.any { it !in ctx.calledUp }) invalid("atleta fora da convocatória")
        if (type in NAMES_ONE && dto.athleteId == null) invalid("atleta")
        if (type == GameEventType.SUBSTITUTION && (dto.athleteId == null || dto.athleteInId == null)) {
            invalid(
                "substituição",
            )
        }
        if (outcome == "AUTOGOLO" && dto.athleteId != null) invalid("autogolo")
    }

    private fun checkDetails(type: GameEventType, details: GameEventDetails, ctx: ValidationContext) {
        if (details.assistId != null && details.assistId !in ctx.calledUp) invalid("assistência")
        if (type == GameEventType.LAYOUT) {
            val layout = details.layout
            if (!ctx.recordPlayers || layout.isNullOrEmpty() || layout.any { it !in ctx.calledUp }) invalid("lugares")
        } else if (details.layout != null) {
            invalid("lugares")
        }
        if (type == GameEventType.TACTIC && details.tactic !in ctx.tactics) invalid("tática")
        val principle = details.principle
        if (principle != null && referencialService.referencial().principles.none { it.code == principle }) {
            invalid("princípio")
        }
    }

    private fun invalid(what: String): Nothing = throw BadRequestException(Messages.LIVE_EVENT_INVALID.format(what))

    private fun requireDevice(deviceId: String?): String =
        deviceId?.trim()?.takeIf {
            it.isNotEmpty() && it.length <= MAX_DEVICE
        } ?: throw BadRequestException(Messages.LIVE_DEVICE_REQUIRED)

    private fun requireHolder(eventId: UUID, device: String) {
        val lock = lockRepository.findByEventId(eventId)
        if (lock == null || lock.deviceId != device) throw ConflictException(Messages.LIVE_LOCK_NOT_HELD)
    }

    /** Corrections come from the recording device, or from any device once nobody is recording. */
    private fun requireHolderOrFree(eventId: UUID, device: String) {
        val lock = lockRepository.findByEventId(eventId) ?: return
        if (isBlocked(lock, device, takeOver = false, now = Instant.now())) {
            throw ConflictException(Messages.LIVE_LOCK_HELD.format(holderName(lock)))
        }
    }

    private fun lockStatus(eventId: UUID, deviceId: String?): RecordingLockResponse {
        val lock = lockRepository.findByEventId(eventId)
        val now = Instant.now()
        if (lock == null) return RecordingLockResponse(false, null, null, true)
        val mine = deviceId != null && lock.deviceId == deviceId
        return RecordingLockResponse(
            heldByYou = mine,
            holderName = if (mine) null else holderName(lock),
            takenAt = lock.takenAt,
            available = !mine && isStale(lock, now),
        )
    }

    private fun isStale(lock: GameRecordingLock, now: Instant) =
        Duration.between(lock.lastSeenAt, now) > STALE_AFTER

    private fun holderName(lock: GameRecordingLock) =
        coachRepository.findById(lock.coachId).orElse(null)?.name ?: "Outro treinador"

    private fun gameOf(teamId: UUID, eventId: UUID): TeamEvent {
        val event = eventRepository.findById(eventId).orElseThrow { NotFoundException(Messages.EVENT_NOT_FOUND) }
        if (event.teamId != teamId) throw NotFoundException(Messages.EVENT_NOT_FOUND)
        if (event.type != TeamEventType.GAME) throw BadRequestException(Messages.LIVE_ONLY_GAME)
        return event
    }

    private fun accessibleTeam(teamId: UUID, coachId: UUID, access: TeamAccess) {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        coachTeamAccess.requireFeature(team, coachId, Feature.LIVE_GAME, access)
    }

    private fun GameEvent.toDto() = GameEventDto(
        id = id,
        half = half,
        second = second,
        seq = seq,
        team = team,
        type = type,
        outcome = outcome,
        athleteId = athleteId,
        athleteInId = athleteInId,
        recordedAt = recordedAt,
        details = details,
    )

    private companion object {
        const val MAX_BATCH = 200
        const val MAX_SECOND = 3600
        const val MAX_DEVICE = 60
        val STALE_AFTER: Duration = Duration.ofSeconds(45)

        /** The device a game ended from the coach's alerts is recorded from. */
        const val FINISH_DEVICE = "alerta"
        const val DEFAULT_HALF_MINUTES = 25
        const val SECONDS_PER_MINUTE = 60

        /** Lines about who is on court, or what happened to one of our players: they need players recorded. */
        val PLAYER_LINEUP_TYPES =
            setOf(GameEventType.STARTER, GameEventType.SUBSTITUTION, GameEventType.RETURN, GameEventType.INJURY)

        /** Lines that name exactly one of our players. */
        val NAMES_ONE = setOf(GameEventType.STARTER, GameEventType.RETURN, GameEventType.INJURY)

        const val US = "US"
        const val THEM = "THEM"
    }
}
