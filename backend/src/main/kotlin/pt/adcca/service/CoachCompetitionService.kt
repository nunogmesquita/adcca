package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.TeamCompetitionResponse
import pt.adcca.controller.dto.UpdateCompetitionRequest
import pt.adcca.controller.dto.toResponse
import pt.adcca.error.ForbiddenException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.TeamCompetition
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamCompetitionRepository
import pt.adcca.repository.TeamRepository
import java.util.UUID

@Service
class CoachCompetitionService(
    private val teamRepository: TeamRepository,
    private val teamCompetitionRepository: TeamCompetitionRepository,
    private val seasonRepository: SeasonRepository,
) {

    fun getCompetition(teamId: UUID, coachId: UUID, season: String?): TeamCompetitionResponse? {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))

        validateCoachMembership(team.coaches.map { it.id!! }, coachId)

        val resolvedSeason = season ?: getActiveSeasonName()
        val competition = teamCompetitionRepository.findByTeamIdAndSeason(teamId, resolvedSeason)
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

        validateCoachMembership(team.coaches.map { it.id!! }, coachId)

        val activeSeason = getActiveSeasonName()
        val existing = teamCompetitionRepository.findByTeamIdAndSeason(teamId, activeSeason)

        val competition = if (existing != null) {
            updateExisting(existing, request)
        } else {
            createNew(team, activeSeason, request)
        }

        return competition.toResponse()
    }

    @Transactional
    fun deleteCompetition(teamId: UUID, coachId: UUID) {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))

        validateCoachMembership(team.coaches.map { it.id!! }, coachId)

        val activeSeason = getActiveSeasonName()
        teamCompetitionRepository.deleteByTeamIdAndSeason(teamId, activeSeason)
    }

    private fun updateExisting(
        existing: TeamCompetition,
        request: UpdateCompetitionRequest,
    ): TeamCompetition {
        existing.competitionName = request.competitionName
        existing.serie = request.serie
        existing.position = request.position
        existing.points = request.points
        existing.gamesPlayed = request.gamesPlayed
        existing.wins = request.wins
        existing.draws = request.draws
        existing.losses = request.losses
        existing.goalsFor = request.goalsFor
        existing.goalsAgainst = request.goalsAgainst
        existing.nextOpponents = request.nextOpponents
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
            serie = request.serie,
            position = request.position,
            points = request.points,
            gamesPlayed = request.gamesPlayed,
            wins = request.wins,
            draws = request.draws,
            losses = request.losses,
            goalsFor = request.goalsFor,
            goalsAgainst = request.goalsAgainst,
            nextOpponents = request.nextOpponents,
        )
        return teamCompetitionRepository.save(competition)
    }

    private fun validateCoachMembership(coachIds: List<UUID>, coachId: UUID) {
        if (coachId !in coachIds) {
            throw ForbiddenException("Não tem permissão para aceder a esta equipa")
        }
    }

    private fun getActiveSeasonName(): String {
        val activeSeason = seasonRepository.findByIsActiveTrue()
            .orElseThrow { NotFoundException("Nenhuma época ativa encontrada") }
        return activeSeason.name
    }
}
