package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AthleteAvailabilityResponse
import pt.adcca.controller.dto.AttendanceStatsResponse
import pt.adcca.controller.dto.OpenInjuryResponse
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.findActiveName

/** Whether an athlete is injured, and how much of this season's training they attended. */
@Service
class AthleteAvailabilityService(
    private val injuryService: InjuryService,
    private val attendanceRepository: SessionAttendanceRepository,
    private val eventRepository: TeamEventRepository,
    private val teamRepository: TeamRepository,
    private val seasonRepository: SeasonRepository,
) {

    @Transactional(readOnly = true)
    fun of(athleteId: UUID, scope: HistoryScope) = AthleteAvailabilityResponse(
        allSeasons = scope.allSeasons,
        canEdit = scope.mayWrite,
        // Injuries are not tied to a season, so only those who see every season see them.
        injury = if (scope.allSeasons) {
            injuryService.open(listOf(athleteId))[athleteId]?.let { OpenInjuryResponse(it.startedOn, it.description) }
        } else {
            null
        },
        attendance = attendance(athleteId, scope),
    )

    /** This season's recorded trainings, in every team of the athlete; those as a guest don't count. */
    private fun attendance(athleteId: UUID, scope: HistoryScope): AttendanceStatsResponse {
        val season = seasonRepository.findActiveName()
        val rows = attendanceRepository.findByAthleteId(athleteId).filter { !it.guest }
        val teamOf = eventRepository.findAllById(rows.map { it.eventId }).associate { it.id!! to it.teamId }
        val seasonOf = teamRepository.findAllById(teamOf.values.toSet()).associate { it.id!! to it.activity.season }
        val mine = rows.filter { row ->
            val played = seasonOf[teamOf[row.eventId]]
            played != null && played == season && scope.allows(played)
        }
        val attended = mine.count { AttendanceRules.attended(it.status) }
        return AttendanceStatsResponse(mine.size, attended, AttendanceRules.percent(mine.size, attended))
    }
}
