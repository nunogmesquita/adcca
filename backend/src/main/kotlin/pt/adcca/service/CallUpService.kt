package pt.adcca.service

import java.util.UUID
import org.springframework.dao.OptimisticLockingFailureException
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.CallUpPlayerResponse
import pt.adcca.controller.dto.CallUpResponse
import pt.adcca.controller.dto.SaveCallUpRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.CalledUpPlayer
import pt.adcca.model.CallUp
import pt.adcca.model.Team
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CallUpRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository

/** Who is called up for a game, and where and when they meet. */
@Service
class CallUpService(
    private val coachTeamAccess: CoachTeamAccess,
    private val teamRepository: TeamRepository,
    private val eventRepository: TeamEventRepository,
    private val callUpRepository: CallUpRepository,
    private val athleteRepository: AthleteRepository,
    private val injuryService: InjuryService,
    private val coachRepository: CoachRepository,
    private val squadService: CoachSquadService,
    private val emdService: EmdService,
    private val modelo2Service: Modelo2Service,
    private val documentService: DocumentService,
) {

    @Transactional(readOnly = true)
    fun get(teamId: UUID, eventId: UUID, coachId: UUID): CallUpResponse {
        val team = accessibleTeam(teamId, coachId, TeamAccess.READ)
        val event = gameOf(teamId, eventId)
        return toResponse(team, event, callUpRepository.findByEventId(event.id!!), coachId)
    }

    @Transactional
    fun save(teamId: UUID, eventId: UUID, coachId: UUID, request: SaveCallUpRequest): CallUpResponse {
        val team = accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val event = gameOf(teamId, eventId)
        val max = request.maxPlayers ?: CallUp.DEFAULT_MAX_PLAYERS
        if (max !in 1..MAX_ALLOWED) throw BadRequestException(Messages.CALL_UP_MAX)
        val players = validatedPlayers(team, request)

        val existing = callUpRepository.findByEventId(event.id!!)
        if (existing != null && existing.version != request.version) throw stale(existing)
        val callUp = existing ?: CallUp(event.id!!)
        callUp.maxPlayers = max
        callUp.meetingTime = request.meetingTime
        callUp.meetingPlace = request.meetingPlace?.trim()?.ifEmpty { null }
        callUp.kit = request.kit?.trim()?.ifEmpty { null }
        callUp.notes = request.notes?.trim()?.ifEmpty { null }
        callUp.updatedBy = coachId
        callUp.players.clear()
        callUp.players.addAll(players)
        try {
            return toResponse(team, event, callUpRepository.saveAndFlush(callUp), coachId)
        } catch (e: OptimisticLockingFailureException) {
            throw ConflictException(Messages.CALL_UP_STALE_ANON).apply { initCause(e) }
        }
    }

    private fun validatedPlayers(team: Team, request: SaveCallUpRequest): List<CalledUpPlayer> {
        val rows = request.players.orEmpty().map { requested ->
            val athleteId = requested.athleteId ?: throw BadRequestException(Messages.CALL_UP_NOT_IN_SQUAD)
            athleteId to (requested.guest == true)
        }
        if (rows.map { it.first }.toSet().size != rows.size) throw BadRequestException(Messages.CALL_UP_DUPLICATE)
        val squadIds = squadService.activeSquad(team).map { it.athlete.id!! }.toSet()
        val athletes = athleteRepository.findAllById(rows.map { it.first }).associateBy { it.id!! }
        val injured = injuryService.blockedFromGames(squadIds + rows.map { it.first })
        return rows.map { (athleteId, guest) ->
            val athlete = athletes[athleteId] ?: throw NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId))
            checkCanBeCalled(athlete.name, athleteId, guest, squadIds, injured)
            CalledUpPlayer(athleteId, guest)
        }
    }

    /** A squad member, or a guest, not held back by an injury. */
    private fun checkCanBeCalled(
        name: String,
        athleteId: UUID,
        guest: Boolean,
        squadIds: Set<UUID>,
        injured: Set<UUID>,
    ) {
        if (!guest && athleteId !in squadIds) throw BadRequestException(Messages.CALL_UP_NOT_IN_SQUAD)
        if (athleteId in injured) throw BadRequestException(Messages.CALL_UP_INJURED.format(name))
    }

    private fun injuredIds(team: Team): Set<UUID> =
        injuryService.blockedFromGames(squadService.activeSquad(team).map { it.athlete.id!! })

    private fun toResponse(team: Team, event: TeamEvent, callUp: CallUp?, coachId: UUID): CallUpResponse {
        val called = callUp?.players.orEmpty().associateBy { it.athleteId }
        val injured = injuredIds(team)
        val everyone = squadService.activeSquad(team).map { it.athlete.id!! } + called.keys
        val emd = if (TeamFeatures.of(team).emd) emdService.statuses(everyone.toSet()) else emptyMap()
        val modelo2 = if (SportRules.needsModelo2(team.activity.sport)) {
            modelo2Service.statuses(everyone.toSet())
        } else {
            emptyMap()
        }
        val photos = documentService.getPhotoUrls(EntityType.ATHLETE, everyone.toSet())
        val squad = squadService.activeSquad(team).sortedWith(compareBy(nullsLast()) { it.jerseyNumber }).map {
            CallUpPlayerResponse(
                athleteId = it.athlete.id!!,
                name = it.athlete.name,
                jerseyNumber = it.jerseyNumber,
                position = it.position,
                birthYear = it.athlete.birthDate.year,
                birthDate = it.athlete.birthDate,
                guest = false,
                called = it.athlete.id in called,
                injured = it.athlete.id in injured,
                emd = emd[it.athlete.id],
                modelo2 = modelo2[it.athlete.id],
                photoUrl = photos[it.athlete.id],
            )
        }
        val squadIds = squad.map { it.athleteId }.toSet()
        val guestIds = called.values.filter { it.athleteId !in squadIds }.map { it.athleteId }
        val guests = athleteRepository.findAllById(guestIds).map {
            CallUpPlayerResponse(
                it.id!!,
                it.name,
                null,
                null,
                it.birthDate.year,
                it.birthDate,
                guest = true,
                called = true,
                injured = it.id in injured,
                emd = emd[it.id],
                modelo2 = modelo2[it.id],
                photoUrl = photos[it.id],
            )
        }
        return CallUpResponse(
            eventId = event.id!!,
            version = callUp?.version,
            maxPlayers = callUp?.maxPlayers ?: CallUp.DEFAULT_MAX_PLAYERS,
            meetingTime = callUp?.meetingTime,
            meetingPlace = callUp?.meetingPlace,
            kit = callUp?.kit,
            notes = callUp?.notes,
            players = squad + guests,
            whatsappGroupLink = team.effectiveWhatsappGroupLink.takeIf { coachTeamAccess.canWrite(team, coachId) },
        )
    }

    private fun stale(callUp: CallUp): ConflictException {
        val who = callUp.updatedBy?.let { coachRepository.findById(it).orElse(null)?.name }
        return ConflictException(if (who != null) Messages.CALL_UP_STALE.format(who) else Messages.CALL_UP_STALE_ANON)
    }

    private fun gameOf(teamId: UUID, eventId: UUID): TeamEvent {
        val event = eventRepository.findById(eventId).orElseThrow { NotFoundException(Messages.EVENT_NOT_FOUND) }
        if (event.teamId != teamId) throw NotFoundException(Messages.EVENT_NOT_FOUND)
        if (event.type != TeamEventType.GAME) throw BadRequestException(Messages.CALL_UP_ONLY_GAME)
        return event
    }

    private fun accessibleTeam(teamId: UUID, coachId: UUID, access: TeamAccess): Team {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        coachTeamAccess.requireFeature(team, coachId, Feature.GAMES, access)
        return team
    }

    private companion object {
        const val MAX_ALLOWED = 30
    }
}
