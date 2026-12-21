package pt.adcca.service

import java.time.Instant
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.GameEffortDto
import pt.adcca.controller.dto.GameEffortsResponse
import pt.adcca.controller.dto.GameEventDto
import pt.adcca.controller.dto.InjuryToRecordResponse
import pt.adcca.controller.dto.MediaLinkRequest
import pt.adcca.controller.dto.MediaLinkResponse
import pt.adcca.controller.dto.SeasonGameLogResponse
import pt.adcca.controller.dto.SeasonGameResultResponse
import pt.adcca.controller.dto.StatOverridesDto
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.GameEffort
import pt.adcca.model.GameEffortId
import pt.adcca.model.GameEvent
import pt.adcca.model.MediaLink
import pt.adcca.model.Team
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.GameEventType
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.AthleteInjuryRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CallUpRepository
import pt.adcca.repository.GameDetailsRepository
import pt.adcca.repository.GameEffortRepository
import pt.adcca.repository.GameEventRepository
import pt.adcca.repository.MediaLinkRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository

/** What a coach adds to a game after it: each player's effort, links to the video, and the season's logs. */
@Service
@Suppress("TooManyFunctions")
class GameExtrasService(
    private val coachTeamAccess: CoachTeamAccess,
    private val teamRepository: TeamRepository,
    private val eventRepository: TeamEventRepository,
    private val gameDetailsRepository: GameDetailsRepository,
    private val callUpRepository: CallUpRepository,
    private val effortRepository: GameEffortRepository,
    private val mediaRepository: MediaLinkRepository,
    private val gameEventRepository: GameEventRepository,
    private val injuryRepository: AthleteInjuryRepository,
    private val athleteRepository: AthleteRepository,
) {

    @Transactional(readOnly = true)
    fun efforts(teamId: UUID, eventId: UUID, coachId: UUID): GameEffortsResponse {
        accessibleTeam(teamId, coachId, Feature.GAMES, TeamAccess.READ)
        val event = gameOf(teamId, eventId)
        val efforts = effortRepository.findByIdEventId(event.id!!)
            .map { GameEffortDto(it.id.athleteId, it.rpe, it.minutes) }
        return GameEffortsResponse(efforts)
    }

    /** Replaces the game's efforts with those sent; only called-up players, 0-10. */
    @Transactional
    fun saveEfforts(teamId: UUID, eventId: UUID, coachId: UUID, efforts: List<GameEffortDto>): GameEffortsResponse {
        accessibleTeam(teamId, coachId, Feature.GAMES, TeamAccess.WRITE)
        val event = gameOf(teamId, eventId)
        val called = calledUp(event)
        val valid = efforts.map { validEffort(it, called) }.associateBy { it.athleteId }.values
        effortRepository.deleteByIdEventId(event.id!!)
        effortRepository.flush()
        effortRepository.saveAll(
            valid.map {
                GameEffort(
                    GameEffortId(event.id!!, it.athleteId!!),
                    it.rpe!!,
                    it.minutes,
                    coachId,
                    Instant.now(),
                )
            },
        )
        return GameEffortsResponse(valid.toList())
    }

    @Transactional(readOnly = true)
    fun statOverrides(teamId: UUID, eventId: UUID, coachId: UUID): StatOverridesDto {
        accessibleTeam(teamId, coachId, Feature.LIVE_GAME, TeamAccess.READ)
        val event = gameOf(teamId, eventId)
        return StatOverridesDto(gameDetailsRepository.findByEventId(event.id!!)?.statOverrides.orEmpty())
    }

    /** Replaces the game's corrected team totals; a total left out goes back to what was recorded. */
    @Transactional
    fun saveStatOverrides(teamId: UUID, eventId: UUID, coachId: UUID, dto: StatOverridesDto): StatOverridesDto {
        accessibleTeam(teamId, coachId, Feature.LIVE_GAME, TeamAccess.WRITE)
        val event = gameOf(teamId, eventId)
        val details = gameDetailsRepository.findByEventId(event.id!!)
            ?: throw NotFoundException(Messages.EVENT_NOT_FOUND)
        dto.overrides.forEach { (key, value) ->
            val (side, stat) = key.split(".").takeIf { it.size == 2 } ?: invalidOverride(key)
            if (side !in SIDES || stat !in OVERRIDABLE || value !in 0..MAX_OVERRIDE) invalidOverride(key)
        }
        details.statOverrides = dto.overrides.toMap()
        gameDetailsRepository.save(details)
        return StatOverridesDto(details.statOverrides)
    }

    /**
     * Players hurt in this team's live games who have no injury started that day, and whom the coach
     * did not waive: each stays an alert until one or the other.
     */
    @Transactional(readOnly = true)
    fun injuriesToRecord(teamId: UUID, coachId: UUID): List<InjuryToRecordResponse> {
        accessibleTeam(teamId, coachId, Feature.LIVE_GAME, TeamAccess.READ)
        return injuriesToRecordOf(teamId)
    }

    /** [injuriesToRecord] without the access check, for the coach's own alerts. */
    @Transactional(readOnly = true)
    fun injuriesToRecordOf(teamId: UUID): List<InjuryToRecordResponse> {
        val games = eventRepository.findByTeamIdAndTypeOrderByStartsAt(teamId, TeamEventType.GAME)
            .associateBy { it.id!! }
        val hurt = gameEventRepository.findByEventIdIn(games.keys)
            .filter { it.type == GameEventType.INJURY && it.athleteId != null }
        if (hurt.isEmpty()) return emptyList()
        val details = gameDetailsRepository.findByEventIdIn(games.keys).associateBy { it.eventId }
        val athleteIds = hurt.mapNotNull { it.athleteId }.toSet()
        val startedOn = injuryRepository.findByAthleteIdIn(athleteIds).map { it.athleteId to it.startedOn }.toSet()
        val names = athleteRepository.findAllById(athleteIds).associate { it.id!! to it.name }
        return hurt.distinctBy { it.eventId to it.athleteId }.mapNotNull { line ->
            val game = games.getValue(line.eventId)
            val d = details[line.eventId] ?: return@mapNotNull null
            val athleteId = line.athleteId!!
            val day = game.startsAt.atZone(CalendarRules.LISBON).toLocalDate()
            if (athleteId in d.injuriesWaived || (athleteId to day) in startedOn) return@mapNotNull null
            InjuryToRecordResponse(
                game.id!!,
                game.startsAt,
                d.opponent,
                athleteId,
                names[athleteId].orEmpty(),
                line.half,
                line.second,
            )
        }
    }

    /** The coach chose not to record this player's injury from the game: the alert stops. */
    @Transactional
    fun waiveInjury(teamId: UUID, eventId: UUID, athleteId: UUID, coachId: UUID) {
        accessibleTeam(teamId, coachId, Feature.LIVE_GAME, TeamAccess.WRITE)
        val event = gameOf(teamId, eventId)
        val details = gameDetailsRepository.findByEventId(event.id!!)
            ?: throw NotFoundException(Messages.EVENT_NOT_FOUND)
        if (athleteId !in details.injuriesWaived) details.injuriesWaived = details.injuriesWaived + athleteId
        gameDetailsRepository.save(details)
    }

    private fun invalidOverride(key: String): Nothing =
        throw BadRequestException(Messages.LIVE_EVENT_INVALID.format(key))

    private fun calledUp(event: TeamEvent): Set<UUID> =
        callUpRepository.findByEventId(event.id!!)?.players.orEmpty().map { it.athleteId }.toSet()

    /** A called-up player with an effort from 0 to 10 and, when known, the minutes played. */
    private fun validEffort(dto: GameEffortDto, called: Set<UUID>): GameEffortDto {
        val athlete = dto.athleteId
        val rpe = dto.rpe
        if (athlete == null || rpe == null) throw BadRequestException(Messages.EFFORT_INVALID)
        if (rpe !in 0..MAX_RPE || athlete !in called) throw BadRequestException(Messages.EFFORT_INVALID)
        if (dto.minutes != null && dto.minutes !in 0..MAX_MINUTES) throw BadRequestException(Messages.EFFORT_INVALID)
        return dto
    }

    @Transactional(readOnly = true)
    fun media(teamId: UUID, eventId: UUID, coachId: UUID): List<MediaLinkResponse> {
        accessibleTeam(teamId, coachId, Feature.LIVE_GAME, TeamAccess.READ)
        val event = ownEvent(teamId, eventId)
        return mediaRepository.findByEventIdOrderByCreatedAt(event.id!!).map { it.toResponse() }
    }

    @Transactional
    fun addMedia(teamId: UUID, eventId: UUID, coachId: UUID, request: MediaLinkRequest): MediaLinkResponse {
        accessibleTeam(teamId, coachId, Feature.LIVE_GAME, TeamAccess.WRITE)
        val event = ownEvent(teamId, eventId)
        val link = MediaLink(event.id!!, HttpsLinks.required(request.url), createdBy = coachId)
        return mediaRepository.save(apply(link, request, event)).toResponse()
    }

    @Transactional
    fun updateMedia(
        teamId: UUID,
        eventId: UUID,
        linkId: UUID,
        coachId: UUID,
        request: MediaLinkRequest,
    ): MediaLinkResponse {
        accessibleTeam(teamId, coachId, Feature.LIVE_GAME, TeamAccess.WRITE)
        val event = ownEvent(teamId, eventId)
        val link = ownLink(event.id!!, linkId)
        link.url = HttpsLinks.required(request.url)
        return mediaRepository.save(apply(link, request, event)).toResponse()
    }

    @Transactional
    fun removeMedia(teamId: UUID, eventId: UUID, linkId: UUID, coachId: UUID) {
        accessibleTeam(teamId, coachId, Feature.LIVE_GAME, TeamAccess.WRITE)
        val event = ownEvent(teamId, eventId)
        mediaRepository.delete(ownLink(event.id!!, linkId))
    }

    /** The log of every game of the team that has one, oldest first, to add up a season. */
    @Transactional(readOnly = true)
    fun seasonLogs(teamId: UUID, coachId: UUID): List<SeasonGameLogResponse> {
        accessibleTeam(teamId, coachId, Feature.LIVE_GAME, TeamAccess.READ)
        val games = eventRepository.findByTeamIdAndTypeOrderByStartsAt(teamId, TeamEventType.GAME)
        val details = gameDetailsRepository.findByEventIdIn(games.mapNotNull { it.id }).associateBy { it.eventId }
        return games.mapNotNull { game ->
            val log = gameEventRepository.findByEventIdOrderByHalfAscSecondAscSeqAsc(game.id!!)
            val d = details[game.id]
            if (log.isEmpty() || d == null) {
                null
            } else {
                SeasonGameLogResponse(
                    game.id!!,
                    game.startsAt,
                    d.opponent,
                    d.halfMinutes,
                    log.map { it.toDto() },
                    d.official,
                    d.competitionId,
                    d.statOverrides,
                )
            }
        }
    }

    /** Every game of the team with its typed result and who took part, oldest first. */
    @Transactional(readOnly = true)
    fun seasonResults(teamId: UUID, coachId: UUID): List<SeasonGameResultResponse> {
        accessibleTeam(teamId, coachId, Feature.GAMES, TeamAccess.READ)
        val games = eventRepository.findByTeamIdAndTypeOrderByStartsAt(teamId, TeamEventType.GAME)
        val ids = games.mapNotNull { it.id }
        val details = gameDetailsRepository.findByEventIdIn(ids).associateBy { it.eventId }
        val callUps = callUpRepository.findByEventIdIn(ids).associateBy { it.eventId }
        val played = effortRepository.findByIdEventIdIn(ids)
            .filter { (it.minutes ?: 0) > 0 }
            .groupBy({ it.id.eventId }, { it.id.athleteId })
        return games.mapNotNull { game ->
            val d = details[game.id] ?: return@mapNotNull null
            val called = callUps[game.id]?.players.orEmpty().filter { !it.guest }.map { it.athleteId }
            SeasonGameResultResponse(
                eventId = game.id!!,
                startsAt = game.startsAt,
                opponent = d.opponent,
                homeAway = d.homeAway,
                official = d.official,
                competitionId = d.competitionId,
                result = with(GameDetailsService) { d.toResponse().result },
                calledUp = called,
                played = played[game.id].orEmpty().filter { it in called },
            )
        }
    }

    private fun apply(link: MediaLink, request: MediaLinkRequest, event: TeamEvent): MediaLink {
        link.label = request.label?.trim()?.ifEmpty { null }
        val offset = request.kickoffOffsetSeconds
        if (offset != null && offset < 0) throw BadRequestException(Messages.MEDIA_OFFSET_INVALID)
        link.kickoffOffsetSeconds = if (event.type == TeamEventType.GAME) offset else null
        return link
    }

    private fun MediaLink.toResponse() = MediaLinkResponse(id!!, url, label, kickoffOffsetSeconds)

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
    )

    private fun ownLink(eventId: UUID, linkId: UUID): MediaLink {
        val link = mediaRepository.findById(linkId).orElseThrow { NotFoundException(Messages.MEDIA_NOT_FOUND) }
        if (link.eventId != eventId) throw NotFoundException(Messages.MEDIA_NOT_FOUND)
        return link
    }

    private fun ownEvent(teamId: UUID, eventId: UUID): TeamEvent {
        val event = eventRepository.findById(eventId).orElseThrow { NotFoundException(Messages.EVENT_NOT_FOUND) }
        if (event.teamId != teamId) throw NotFoundException(Messages.EVENT_NOT_FOUND)
        return event
    }

    private fun gameOf(teamId: UUID, eventId: UUID): TeamEvent {
        val event = ownEvent(teamId, eventId)
        if (event.type != TeamEventType.GAME) throw BadRequestException(Messages.EFFORT_ONLY_GAME)
        return event
    }

    private fun accessibleTeam(teamId: UUID, coachId: UUID, feature: Feature, access: TeamAccess): Team {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        coachTeamAccess.requireFeature(team, coachId, feature, access)
        return team
    }

    private companion object {
        const val MAX_RPE = 10
        const val MAX_MINUTES = 120
        const val MAX_OVERRIDE = 999
        val SIDES = setOf("US", "THEM")

        /** The team totals a coach may correct after the game; goals stay the live record's. */
        val OVERRIDABLE = setOf("SHOTS", "ON_TARGET", "CORNERS", "FOULS", "YELLOWS", "REDS", "TIMEOUTS")
    }
}
