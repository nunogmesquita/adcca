package pt.adcca.service

import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.TrainedResponse
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.UtPlanRepository

/** How many planned sessions were already held. */
@Service
class AnalysisService(
    private val coachTeamAccess: CoachTeamAccess,
    private val eventRepository: TeamEventRepository,
    private val planRepository: UtPlanRepository,
) {

    @Transactional(readOnly = true)
    fun trained(teamId: UUID, coachId: UUID, from: LocalDate?, to: LocalDate?): TrainedResponse {
        coachTeamAccess.open(teamId, coachId, TeamAccess.READ, Feature.LIVE_GAME)
        val now = Instant.now()
        val sessions = eventRepository.findByTeamIdAndTypeOrderByStartsAt(teamId, TeamEventType.TRAINING)
            .filter { it.endsAt < now }
            .filter { event ->
                val day = LocalDate.ofInstant(event.startsAt, CalendarRules.LISBON)
                (from == null || !day.isBefore(from)) && (to == null || !day.isAfter(to))
            }
        return TrainedResponse(sessions = planRepository.findByEventIdIn(sessions.map { it.id!! }).size)
    }
}
