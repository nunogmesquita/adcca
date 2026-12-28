package pt.adcca.service

import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.InjuredRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.AthleteInjury
import pt.adcca.repository.AthleteInjuryRepository

/** Who is injured. An injury follows the athlete, whichever team they play in. */
@Service
class InjuryService(
    private val injuryRepository: AthleteInjuryRepository,
) {

    @Transactional(readOnly = true)
    fun open(athleteIds: Collection<UUID>): Map<UUID, AthleteInjury> =
        if (athleteIds.isEmpty()) {
            emptyMap()
        } else {
            injuryRepository.findByAthleteIdInAndEndedOnIsNull(athleteIds).associateBy { it.athleteId }
        }

    /** Injured opens an injury, or changes the note of the open one; not injured ends it today. */
    @Transactional
    fun save(athleteId: UUID, coachId: UUID, request: InjuredRequest) {
        val open = injuryRepository.findByAthleteIdInAndEndedOnIsNull(listOf(athleteId))
        val note = request.note?.trim()?.ifBlank { null }
        when {
            request.injured != true -> open.forEach { end(it, coachId) }
            open.isEmpty() -> start(athleteId, coachId, request.startedOn, note)
            // Reported again from a game: what was written before stays unless there is more to say.
            request.startedOn != null && note == null -> Unit
            else -> open.forEach {
                it.description = note
                it.updatedBy = coachId
            }
        }
    }

    private fun start(athleteId: UUID, coachId: UUID, startedOn: LocalDate?, note: String?) {
        if (startedOn?.isAfter(today()) == true) throw BadRequestException(Messages.INJURY_DATES)
        injuryRepository.save(
            AthleteInjury(
                athleteId = athleteId,
                startedOn = startedOn ?: today(),
                description = note,
                createdBy = coachId,
                updatedBy = coachId,
            ),
        )
    }

    private fun end(injury: AthleteInjury, coachId: UUID) {
        injury.endedOn = maxOf(today(), injury.startedOn)
        injury.updatedBy = coachId
    }

    private fun today(): LocalDate = LocalDate.now(CalendarRules.LISBON)
}
