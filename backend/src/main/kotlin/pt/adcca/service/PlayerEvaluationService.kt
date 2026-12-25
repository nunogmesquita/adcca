package pt.adcca.service

import java.time.Instant
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.EvaluatedPlayerResponse
import pt.adcca.controller.dto.PlayerEvaluationDto
import pt.adcca.controller.dto.PlayerEvaluationRequest
import pt.adcca.controller.dto.SaveEvaluationsRequest
import pt.adcca.controller.dto.TeamEvaluationsResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.PlayerEvaluation
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.enums.AgeBand
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.PlayerEvaluationRepository
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository

/** The behaviour evaluation of futsal players, for the FPF certification. Admins fill it in and only they see it. */
@Service
class PlayerEvaluationService(
    private val teamRepository: TeamRepository,
    private val squadService: CoachSquadService,
    private val evaluationRepository: PlayerEvaluationRepository,
    private val eventRepository: TeamEventRepository,
    private val attendanceRepository: SessionAttendanceRepository,
) {

    @Transactional(readOnly = true)
    fun get(teamId: UUID): TeamEvaluationsResponse = response(futsalTeam(teamId))

    @Transactional
    fun save(teamId: UUID, round: Int, request: SaveEvaluationsRequest): TeamEvaluationsResponse {
        if (round !in ROUNDS) throw BadRequestException(Messages.EVALUATION_ROUND_INVALID)
        val team = futsalTeam(teamId)
        val squad = squadService.activeSquad(team).map { it.athlete.id!! }.toSet()
        if (request.players.any { it.athleteId !in squad }) {
            throw BadRequestException(Messages.EVALUATION_NOT_IN_SQUAD)
        }
        val season = team.activity.season
        val existing = evaluationRepository.findByAthleteIdInAndSeason(squad, season)
            .filter { it.round == round }
            .associateBy { it.athleteId }
        request.players.associateBy { it.athleteId }.values.forEach { player ->
            val evaluation = existing[player.athleteId] ?: PlayerEvaluation(player.athleteId, season, round)
            fill(evaluation, player, ratesPerformance(team))
            when {
                !evaluation.isEmpty() -> evaluationRepository.save(evaluation)
                evaluation.id != null -> evaluationRepository.delete(evaluation)
            }
        }
        evaluationRepository.flush()
        return response(team)
    }

    /** The evaluations of these players in [season], by player and round. */
    @Transactional(readOnly = true)
    fun of(athleteIds: Collection<UUID>, season: String): Map<UUID, Map<Int, PlayerEvaluation>> =
        evaluationRepository.findByAthleteIdInAndSeason(athleteIds, season)
            .groupBy { it.athleteId }
            .mapValues { (_, rows) -> rows.associateBy { it.round } }

    private fun fill(evaluation: PlayerEvaluation, player: PlayerEvaluationRequest, withPerformance: Boolean) {
        evaluation.commitment = player.commitment
        evaluation.respect = player.respect
        evaluation.teamwork = player.teamwork
        evaluation.autonomy = player.autonomy
        // A player who also plays up may have one from the older team: this team's page leaves it alone.
        if (withPerformance) evaluation.performance = player.performance
        evaluation.comment = player.comment?.trim()?.ifEmpty { null }
    }

    private fun PlayerEvaluation.isEmpty() =
        listOf(commitment, respect, teamwork, autonomy, performance, comment).all { it == null }

    private fun response(team: Team): TeamEvaluationsResponse {
        val squad = squadService.activeSquad(team)
            .sortedWith(compareBy(nullsLast<Int>()) { member: TeamAthlete -> member.jerseyNumber })
        val ids = squad.map { it.athlete.id!! }
        val evaluations = of(ids, team.activity.season)
        val attendance = attendance(team.id!!, ids)
        return TeamEvaluationsResponse(
            teamId = team.id!!,
            teamName = team.name,
            season = team.activity.season,
            withPerformance = ratesPerformance(team),
            players = squad.map { member ->
                val id = member.athlete.id!!
                val (sessions, attended) = attendance.getValue(id)
                EvaluatedPlayerResponse(
                    athleteId = id,
                    name = member.athlete.name,
                    jerseyNumber = member.jerseyNumber,
                    attendancePercent = AttendanceRules.percent(sessions, attended),
                    rounds = evaluations[id].orEmpty().mapValues { (_, row) -> row.toDto() },
                )
            },
        )
    }

    private fun attendance(teamId: UUID, athleteIds: Collection<UUID>): Map<UUID, Pair<Int, Int>> {
        val trainings = eventRepository.findByTeamIdAndTypeOrderByStartsAt(teamId, TeamEventType.TRAINING)
            .filter { it.startsAt < Instant.now() }
        val rows = attendanceRepository.findByEventIdIn(trainings.mapNotNull { it.id }).groupBy { it.eventId }
        return AttendanceRules.summary(rows, athleteIds)
    }

    private fun futsalTeam(teamId: UUID): Team =
        teamRepository.findByIdWithDetails(teamId)?.takeIf { it.activity.sport == SportRules.FUTSAL }
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))

    companion object {
        val ROUNDS = 1..2

        /** FPF asks for a performance evaluation from the specialisation stage, Sub-15 up. */
        fun ratesPerformance(team: Team): Boolean =
            AgeBand.ofLevel(team.activity.level)?.let { it >= AgeBand.U15 } ?: false

        fun PlayerEvaluation.toDto() =
            PlayerEvaluationDto(commitment, respect, teamwork, autonomy, performance, comment)
    }
}
