package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.TeamCompetitionResponse
import pt.adcca.controller.dto.UpdateCompetitionRequest
import pt.adcca.controller.dto.toResponse
import pt.adcca.controller.dto.UpdateCompetitionRequest.Companion.MAX_OPPONENT_LENGTH
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.TeamCompetition
import pt.adcca.repository.TeamCompetitionRepository
import pt.adcca.repository.TeamRepository

/**
 * A team belongs to one activity and so to one season, so its standings row is always keyed by
 * that season (never the active one): editing last season's team edits last season's standings.
 */
@Service
class CoachCompetitionService(
    private val teamRepository: TeamRepository,
    private val teamCompetitionRepository: TeamCompetitionRepository,
) {

    fun getCompetition(teamId: UUID, coachId: UUID): TeamCompetitionResponse? {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))

        CoachTeamAccess.require(team, coachId)

        val competition = teamCompetitionRepository.findByTeamIdAndSeason(teamId, team.activity.season)
            ?: return null

        return competition.toResponse()
    }

    @Transactional
    fun upsertCompetition(
        teamId: UUID,
        coachId: UUID,
        request: UpdateCompetitionRequest,
    ): TeamCompetitionResponse {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))

        CoachTeamAccess.require(team, coachId)

        val season = team.activity.season
        val existing = teamCompetitionRepository.findByTeamIdAndSeason(teamId, season)

        val competition = if (existing != null) {
            updateExisting(existing, request)
        } else {
            createNew(team, season, request)
        }

        return competition.toResponse()
    }

    @Transactional
    fun deleteCompetition(teamId: UUID, coachId: UUID) {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))

        CoachTeamAccess.require(team, coachId)

        teamCompetitionRepository.deleteByTeamIdAndSeason(teamId, team.activity.season)
    }

    private fun updateExisting(
        existing: TeamCompetition,
        request: UpdateCompetitionRequest,
    ): TeamCompetition {
        existing.applyRequest(request)
        return teamCompetitionRepository.save(existing)
    }

    private fun createNew(
        team: pt.adcca.model.Team,
        season: String,
        request: UpdateCompetitionRequest,
    ): TeamCompetition {
        val competition = TeamCompetition(
            team = team,
            season = season,
            competitionName = request.competitionName,
        )
        competition.applyRequest(request)
        return teamCompetitionRepository.save(competition)
    }

    private fun TeamCompetition.applyRequest(request: UpdateCompetitionRequest) {
        // Bean Validation does not reach list elements on Kotlin constructor parameters.
        if (request.nextOpponents.any { it.length > MAX_OPPONENT_LENGTH }) {
            throw BadRequestException(Messages.COMPETITION_OPPONENT_TOO_LONG.format(MAX_OPPONENT_LENGTH))
        }
        competitionName = request.competitionName
        serie = request.serie
        position = request.position
        points = request.points
        gamesPlayed = request.gamesPlayed
        wins = request.wins
        draws = request.draws
        losses = request.losses
        goalsFor = request.goalsFor
        goalsAgainst = request.goalsAgainst
        nextOpponents = request.nextOpponents
    }
}
