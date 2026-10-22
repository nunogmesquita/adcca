package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.CoachTeamResponse
import pt.adcca.controller.dto.StaffFunctionResponse
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.TeamStaffFunctionRepository

/** The teams of one coach in a season, for the admin's view of that person. */
@Service
class CoachTeamsService(
    private val coachRepository: CoachRepository,
    private val teamService: TeamService,
    private val functionRepository: TeamStaffFunctionRepository,
) {

    /** [season] defaults to the active one. */
    @Transactional(readOnly = true)
    fun teamsOf(coachId: UUID, season: String?): List<CoachTeamResponse> {
        if (!coachRepository.existsById(coachId)) {
            throw NotFoundException(Messages.COACH_NOT_FOUND.format(coachId))
        }
        val teams = teamService.getTeamsByCoach(coachId, season)
        val functions = functionRepository.findByIdCoachId(coachId).groupBy { it.id.teamId }
        return teams.map { team ->
            CoachTeamResponse(
                id = team.id,
                name = team.name,
                sport = team.sport,
                level = team.level,
                functions = functions[team.id].orEmpty()
                    .sortedBy { it.id.function.ordinal }
                    .map { StaffFunctionResponse(it.id.function, it.label) },
            )
        }.sortedWith(compareBy({ it.sport }, { it.level }, { it.name }))
    }
}
