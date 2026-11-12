package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.CompetitionDetailsRequest
import pt.adcca.controller.dto.TeamCompetitionResponse
import pt.adcca.controller.dto.UpdateCompetitionRequest
import pt.adcca.controller.dto.toResponse
import pt.adcca.controller.dto.UpdateCompetitionRequest.Companion.MAX_OPPONENT_LENGTH
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.TeamCompetition
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.GameDetailsRepository
import pt.adcca.repository.TeamCompetitionRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository

/**
 * A team belongs to one activity and so to one season, so its standings row is always keyed by
 * that season (never the active one): editing last season's team edits last season's standings.
 */
@Service
class CoachCompetitionService(
    private val teamRepository: TeamRepository,
    private val teamCompetitionRepository: TeamCompetitionRepository,
    private val eventRepository: TeamEventRepository,
    private val gameRepository: GameDetailsRepository,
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

    /**
     * Sets the competition's name, série and results link, creating it when the team has none. The
     * standings stay as they are. A new name or série also reaches the team's games that carried the
     * old one, so the competition reads the same everywhere.
     */
    @Transactional
    fun saveDetails(teamId: UUID, coachId: UUID, request: CompetitionDetailsRequest): TeamCompetitionResponse {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        CoachTeamAccess.require(team, coachId)

        val name = request.competitionName.trim()
        val link = HttpsLinks.optional(request.resultsUrl)
        val existing = teamCompetitionRepository.findByTeamIdAndSeason(teamId, team.activity.season)
        if (existing == null) {
            val created = TeamCompetition(
                team = team,
                season = team.activity.season,
                competitionName = name,
                serie = request.serie,
                resultsUrl = link,
            )
            return teamCompetitionRepository.save(created).toResponse()
        }
        val oldName = existing.competitionName
        val oldSerie = existing.serie?.toString()
        existing.competitionName = name
        existing.serie = request.serie
        existing.resultsUrl = link
        carryToGames(teamId, oldName, oldSerie, name, request.serie?.toString())
        return teamCompetitionRepository.save(existing).toResponse()
    }

    private fun carryToGames(teamId: UUID, oldName: String, oldSerie: String?, name: String, serie: String?) {
        val eventIds = eventRepository.findByTeamIdAndTypeOrderByStartsAt(
            teamId,
            TeamEventType.GAME,
        ).mapNotNull { it.id }
        gameRepository.findByEventIdIn(eventIds).filter { it.official && it.competition == oldName }.forEach { game ->
            game.competition = name
            if (game.serie == oldSerie) game.serie = serie
        }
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
        resultsUrl = HttpsLinks.optional(request.resultsUrl)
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
