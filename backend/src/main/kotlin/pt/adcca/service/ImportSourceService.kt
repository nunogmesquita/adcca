package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import pt.adcca.controller.dto.ImportSourceResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Team
import pt.adcca.repository.TeamRepository

/**
 * Where a team can import its Caderno tático, Aquecimento or Funções from: any other team of the same
 * sport, of any season and any coach. What is imported is a coaching document, not personal data.
 */
@Service
class ImportSourceService(private val teamRepository: TeamRepository) {

    /** The candidate teams for [target]: same sport, not itself. */
    fun candidateIds(target: Team): List<UUID> =
        teamRepository.findIdsBySport(target.activity.sport).filter { it != target.id }

    /** [withContent] among the candidates, newest season first, then by name. */
    fun list(withContent: Collection<UUID>): List<ImportSourceResponse> =
        teamRepository.findAllById(withContent)
            .sortedWith(compareByDescending<Team> { it.activity.season }.thenBy { it.name.lowercase() })
            .map {
                ImportSourceResponse(
                    teamId = it.id!!,
                    teamName = it.name,
                    level = it.activity.level,
                    season = it.activity.season,
                    coaches = it.coaches.map { c -> c.name }.sortedBy { n -> n.lowercase() },
                )
            }

    /** The team to import from into [target]: another team of the same sport. */
    fun source(target: Team, sourceTeamId: UUID): Team {
        val source = teamRepository.findByIdWithDetails(sourceTeamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(sourceTeamId))
        if (source.id == target.id || source.activity.sport != target.activity.sport) {
            throw BadRequestException(Messages.IMPORT_SOURCE_INVALID)
        }
        return source
    }
}
