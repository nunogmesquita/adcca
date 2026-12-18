package pt.adcca.service

import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.model.roundedMinutes
import pt.adcca.controller.dto.HalfRatingRequest
import pt.adcca.controller.dto.HalfRatingResponse
import pt.adcca.controller.dto.PlayerRatingRequest
import pt.adcca.controller.dto.PlayerRatingResponse
import pt.adcca.controller.dto.TrainedMinutesResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.GameHalfRating
import pt.adcca.model.PlayerPrincipleRating
import pt.adcca.model.Team
import pt.adcca.model.TeamIndicator
import pt.adcca.model.UtPlanExercise
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.GameHalfRatingRepository
import pt.adcca.repository.PlayerPrincipleRatingRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.UtPlanExerciseRepository
import pt.adcca.repository.UtPlanRepository

/** What was trained, from the plans of sessions already held, and the staff's ratings. */
@Service
class AnalysisService(
    private val coachTeamAccess: CoachTeamAccess,
    private val teamRepository: TeamRepository,
    private val eventRepository: TeamEventRepository,
    private val planRepository: UtPlanRepository,
    private val exerciseRepository: UtPlanExerciseRepository,
    private val playerRatingRepository: PlayerPrincipleRatingRepository,
    private val halfRatingRepository: GameHalfRatingRepository,
    private val referencialService: ReferencialService,
    private val squadService: CoachSquadService,
) {

    @Transactional(readOnly = true)
    fun trained(teamId: UUID, coachId: UUID, from: LocalDate?, to: LocalDate?): TrainedMinutesResponse {
        accessibleTeam(teamId, coachId, TeamAccess.READ)
        val now = Instant.now()
        val sessions = eventRepository.findByTeamIdAndTypeOrderByStartsAt(teamId, TeamEventType.TRAINING)
            .filter { it.endsAt < now }
            .filter { event ->
                val day = LocalDate.ofInstant(event.startsAt, CalendarRules.LISBON)
                (from == null || !day.isBefore(from)) && (to == null || !day.isAfter(to))
            }
        val plans = planRepository.findByEventIdIn(sessions.map { it.id!! })
        val done = exerciseRepository.findByPlanIdInOrderByPosition(plans.map { it.id!! }).filter { !it.notDone }
        return TrainedMinutesResponse(
            sessions = plans.size,
            exercises = done.size,
            classified = done.count { it.content.details.principles.isNotEmpty() },
            principles = tally(done) { it.content.details.principles },
            fundamentos = tally(done) { it.content.details.fundamentos },
        )
    }

    private fun tally(exercises: List<UtPlanExercise>, tags: (UtPlanExercise) -> List<String>): Map<String, Int> {
        val seconds = mutableMapOf<String, Int>()
        for (exercise in exercises) {
            val volume = exercise.content.volumeSeconds()
            for (tag in tags(exercise)) seconds.merge(tag, volume, Int::plus)
        }
        return seconds.mapValues { (_, s) -> roundedMinutes(s) }
    }

    @Transactional(readOnly = true)
    fun playerRatings(teamId: UUID, coachId: UUID): List<PlayerRatingResponse> {
        ratingTeam(teamId, coachId, TeamAccess.READ)
        return playerRatingRepository.findByTeamId(teamId)
            .map { PlayerRatingResponse(it.athleteId, it.round, it.principleCode, it.rating) }
    }

    /** Sets one player's rating on one princípio; no rating clears it. */
    @Transactional
    fun savePlayerRating(teamId: UUID, coachId: UUID, request: PlayerRatingRequest) {
        val team = ratingTeam(teamId, coachId, TeamAccess.WRITE)
        val athleteId = request.athleteId ?: throw BadRequestException(Messages.RATING_INVALID)
        val round = request.round?.takeIf { it in 1..ROUNDS } ?: throw BadRequestException(Messages.RATING_INVALID)
        val principle = request.principle.orEmpty()
        val known = referencialService.referencial().principles.any { it.code == principle }
        val inSquad = squadService.activeSquad(team).any { it.athlete.id == athleteId }
        if (!known || !inSquad) throw BadRequestException(Messages.RATING_INVALID)

        val existing = playerRatingRepository
            .findByTeamIdAndAthleteIdAndRoundAndPrincipleCode(teamId, athleteId, round, principle)
        val rating = request.rating
        when {
            rating == null -> existing?.let { playerRatingRepository.delete(it) }
            existing != null -> {
                existing.rating = rating
                existing.ratedBy = coachId
            }
            else -> playerRatingRepository.save(
                PlayerPrincipleRating(teamId, athleteId, round, principle, rating, coachId),
            )
        }
    }

    @Transactional(readOnly = true)
    fun halfRatings(teamId: UUID, coachId: UUID): List<HalfRatingResponse> {
        accessibleTeam(teamId, coachId, TeamAccess.READ)
        val games = eventRepository.findByTeamIdAndTypeOrderByStartsAt(teamId, TeamEventType.GAME)
        return halfRatingRepository.findByEventIdIn(games.map { it.id!! })
            .map { HalfRatingResponse(it.eventId, it.half, it.ratings) }
    }

    @Transactional
    fun saveHalfRating(
        teamId: UUID,
        coachId: UUID,
        eventId: UUID,
        half: Int,
        request: HalfRatingRequest,
    ): HalfRatingResponse {
        accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val event = eventRepository.findById(eventId).filter { it.teamId == teamId && it.type == TeamEventType.GAME }
            .orElseThrow { NotFoundException(Messages.EVENT_NOT_FOUND) }
        val ratings = request.ratings.orEmpty()
        val principles = referencialService.referencial().principles.map { it.code }
        val allowed = TeamIndicator.entries.map { it.name } + principles
        if (half !in 1..2 || !allowed.containsAll(ratings.keys)) throw BadRequestException(Messages.RATING_INVALID)
        val row = halfRatingRepository.findByEventIdAndHalf(event.id!!, half) ?: GameHalfRating(event.id!!, half)
        row.ratings = ratings
        row.ratedBy = coachId
        halfRatingRepository.save(row)
        return HalfRatingResponse(event.id!!, half, ratings)
    }

    private fun ratingTeam(teamId: UUID, coachId: UUID, access: TeamAccess): Team {
        val team = accessibleTeam(teamId, coachId, access)
        if (!TeamFeatures.of(team).playerRatings) throw BadRequestException(Messages.RATING_NOT_USED)
        return team
    }

    private fun accessibleTeam(teamId: UUID, coachId: UUID, access: TeamAccess): Team {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        coachTeamAccess.requireFeature(team, coachId, Feature.LIVE_GAME, access)
        return team
    }

    private companion object {
        const val ROUNDS = 3
    }
}
