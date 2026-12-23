package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AthleteTeamResponse
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamAthleteRepository
import pt.adcca.repository.TeamEventRepository

/** The teams an athlete is on, for the athlete page. */
@Service
class AthleteTeamService(
    private val teamAthleteRepository: TeamAthleteRepository,
    private val seasonService: SeasonService,
    private val attendanceRepository: SessionAttendanceRepository,
    private val eventRepository: TeamEventRepository,
) {

    /**
     * The athlete's teams in [season] (the active season when null). When [visibleTeamIds] is given
     * (a coach), only those teams are returned, so a coach never sees the athlete's other teams.
     */
    @Transactional(readOnly = true)
    fun teamsOf(athleteId: UUID, season: String?, visibleTeamIds: Set<UUID>?): List<AthleteTeamResponse> {
        val target = season ?: seasonService.getActiveSeason().name
        val rows = attendanceRepository.findByAthleteId(athleteId).associateBy { it.eventId }
        val rowsByTeam = eventRepository.findAllById(rows.keys)
            .groupBy({ it.teamId }, { rows.getValue(it.id!!) })
        return teamAthleteRepository.findByAthleteIdAndSeason(athleteId, target)
            .filter { visibleTeamIds == null || it.team.id in visibleTeamIds }
            .map {
                val sheets = rowsByTeam[it.team.id].orEmpty()
                AthleteTeamResponse(
                    teamId = it.team.id.toString(),
                    teamName = it.team.name,
                    activityId = it.team.activity.id.toString(),
                    sport = it.team.activity.sport,
                    level = it.team.activity.level,
                    season = it.team.activity.season,
                    jerseyNumber = it.jerseyNumber,
                    position = it.position?.name,
                    sessions = sheets.size,
                    attended = sheets.count { row -> AttendanceRules.attended(row.status) },
                )
            }
    }
}
