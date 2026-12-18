package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.CompetitionRequest
import pt.adcca.controller.dto.CompetitionTableResponse
import pt.adcca.controller.dto.TeamCompetitionResponse
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.GameDetails
import pt.adcca.model.Team
import pt.adcca.model.TeamCompetition
import pt.adcca.model.enums.CompetitionKind
import pt.adcca.model.enums.GameStatus
import pt.adcca.repository.GameDetailsRepository
import pt.adcca.repository.TeamCompetitionRepository
import pt.adcca.repository.TeamRepository

/**
 * A team's competitions of its season: a league's phases and its cups, in the order they were added.
 * A team belongs to one activity and so to one season, so they are always keyed by that season.
 * A league's table is worked out from its games; only its position is typed.
 */
@Service
class CoachCompetitionService(
    private val coachTeamAccess: CoachTeamAccess,
    private val teamRepository: TeamRepository,
    private val repository: TeamCompetitionRepository,
    private val gameRepository: GameDetailsRepository,
) {

    @Transactional(readOnly = true)
    fun list(teamId: UUID, coachId: UUID): List<TeamCompetitionResponse> {
        val team = accessibleTeam(teamId, coachId, TeamAccess.READ)
        return responses(repository.findByTeamIdAndSeasonOrderByCreatedAtAsc(teamId, team.activity.season))
    }

    /** A team's competitions, for the club's admin, who may open every team. */
    @Transactional(readOnly = true)
    fun listForAdmin(teamId: UUID): List<TeamCompetitionResponse> {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        return responses(repository.findByTeamIdAndSeasonOrderByCreatedAtAsc(teamId, team.activity.season))
    }

    @Transactional
    fun create(teamId: UUID, coachId: UUID, request: CompetitionRequest): TeamCompetitionResponse {
        val team = accessibleTeam(teamId, coachId, TeamAccess.WRITE)
        val entry = TeamCompetition(team = team, season = team.activity.season, competitionName = "")
        entry.apply(request)
        return responses(listOf(repository.save(entry))).single()
    }

    /** Changes an entry; a new name or phase reaches the games that belong to it. */
    @Transactional
    fun update(teamId: UUID, coachId: UUID, id: UUID, request: CompetitionRequest): TeamCompetitionResponse {
        val entry = entryOf(teamId, coachId, id, TeamAccess.WRITE)
        entry.apply(request)
        gameRepository.findByCompetitionIdIn(listOf(id)).forEach {
            it.competition = entry.competitionName
            it.serie = entry.phase
        }
        return responses(listOf(repository.save(entry))).single()
    }

    /** Removes an entry; its games keep the competition's name but no longer count in a table. */
    @Transactional
    fun delete(teamId: UUID, coachId: UUID, id: UUID) {
        val entry = entryOf(teamId, coachId, id, TeamAccess.WRITE)
        gameRepository.findByCompetitionIdIn(listOf(id)).forEach { it.competitionId = null }
        repository.delete(entry)
    }

    /** The entry [id] of team [teamId], for linking a game to it. */
    fun entryOfTeam(teamId: UUID, id: UUID): TeamCompetition =
        repository.findById(id).orElse(null)?.takeIf { it.team.id == teamId }
            ?: throw NotFoundException(Messages.COMPETITION_NOT_FOUND)

    fun responses(entries: List<TeamCompetition>): List<TeamCompetitionResponse> {
        val games = gameRepository.findByCompetitionIdIn(entries.mapNotNull { it.id }).groupBy { it.competitionId }
        return entries.map { entry ->
            val own = games[entry.id].orEmpty()
            TeamCompetitionResponse(
                id = entry.id!!,
                name = entry.competitionName,
                phase = entry.phase,
                kind = entry.kind,
                resultsUrl = entry.resultsUrl,
                position = entry.position.takeIf { entry.kind == CompetitionKind.LEAGUE },
                games = own.size,
                table = if (entry.kind == CompetitionKind.LEAGUE) tableOf(own) else null,
            )
        }
    }

    private fun TeamCompetition.apply(request: CompetitionRequest) {
        competitionName = request.name.trim()
        phase = request.phase?.trim()?.ifEmpty { null }
        kind = request.kind ?: CompetitionKind.LEAGUE
        resultsUrl = HttpsLinks.optional(request.resultsUrl)
        position = request.position.takeIf { kind == CompetitionKind.LEAGUE }
    }

    private fun entryOf(teamId: UUID, coachId: UUID, id: UUID, access: TeamAccess): TeamCompetition {
        accessibleTeam(teamId, coachId, access)
        return entryOfTeam(teamId, id)
    }

    private fun accessibleTeam(teamId: UUID, coachId: UUID, access: TeamAccess): Team {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        coachTeamAccess.require(team, coachId, access)
        return team
    }

    companion object {
        /** The table from official games that went ahead and have a result, by the score at full time. */
        fun tableOf(games: List<GameDetails>): CompetitionTableResponse {
            val played = games.filter {
                it.official && it.status == GameStatus.SCHEDULED && it.goalsFor != null && it.goalsAgainst != null
            }
            val goalsFor = played.sumOf { it.goalsFor!! }
            val goalsAgainst = played.sumOf { it.goalsAgainst!! }
            return CompetitionTableResponse(
                played = played.size,
                wins = played.count { it.goalsFor!! > it.goalsAgainst!! },
                draws = played.count { it.goalsFor == it.goalsAgainst },
                losses = played.count { it.goalsFor!! < it.goalsAgainst!! },
                goalsFor = goalsFor,
                goalsAgainst = goalsAgainst,
            )
        }
    }
}
