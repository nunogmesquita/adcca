package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.model.ScheduleSlot
import pt.adcca.repository.TeamRepository

/** One team's own weekly slots, for showing an activity's timetable team by team. */
data class TeamTimetable(val teamName: String, val slots: List<ScheduleSlot>)

/**
 * An activity split into teams that train on their own days lists every team's slots in its
 * timetable, which reads as one group training three times a day. This gives those activities'
 * slots team by team instead.
 */
@Service
class TeamTimetableService(private val teamRepository: TeamRepository) {

    /** For each of [activityIds] with two or more teams on their own schedule, those teams' slots by name. */
    @Transactional(readOnly = true)
    fun splitByTeam(activityIds: Collection<UUID>): Map<UUID, List<TeamTimetable>> {
        if (activityIds.isEmpty()) return emptyMap()
        return teamRepository.findByActivityIdIn(activityIds)
            .filter { !it.schedule.isNullOrEmpty() }
            .groupBy { it.activity.id!! }
            .filterValues { it.size >= 2 }
            .mapValues { (_, teams) ->
                teams.sortedBy { it.name }.map { TeamTimetable(it.name, it.schedule!!) }
            }
    }
}
