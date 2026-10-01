package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.SeasonCoachResponse
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Coach
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.SeasonRepository
import java.util.UUID

/**
 * Manages the deliberate assignment of (global) coaches to a season. Coaches do NOT
 * auto-transition between seasons; an admin assigns/unassigns them per season. This is an
 * organizational record only and does not gate activities or payments.
 */
@Service
class SeasonCoachService(
    private val seasonRepository: SeasonRepository,
    private val coachRepository: CoachRepository,
) {

    @Transactional(readOnly = true)
    fun listCoaches(seasonId: UUID): List<SeasonCoachResponse> {
        val season = seasonRepository.findById(seasonId)
            .orElseThrow { NotFoundException(Messages.SEASON_NOT_FOUND) }
        return season.coaches
            .sortedBy { it.name.lowercase() }
            .map { it.toSeasonCoachResponse() }
    }

    /**
     * Assigns a coach to a season. Idempotent: assigning an already-assigned coach is a no-op
     * (the Set membership handles de-duplication).
     */
    @Transactional
    fun assignCoach(seasonId: UUID, coachId: UUID): List<SeasonCoachResponse> {
        val season = seasonRepository.findById(seasonId)
            .orElseThrow { NotFoundException(Messages.SEASON_NOT_FOUND) }
        val coach = coachRepository.findById(coachId)
            .orElseThrow { NotFoundException(Messages.COACH_NOT_FOUND.format(coachId)) }

        season.coaches.add(coach)
        seasonRepository.save(season)

        return season.coaches
            .sortedBy { it.name.lowercase() }
            .map { it.toSeasonCoachResponse() }
    }

    /**
     * Removes a coach from a season. Idempotent: unassigning a coach that is not a member is a no-op.
     */
    @Transactional
    fun unassignCoach(seasonId: UUID, coachId: UUID) {
        val season = seasonRepository.findById(seasonId)
            .orElseThrow { NotFoundException(Messages.SEASON_NOT_FOUND) }
        val removed = season.coaches.removeIf { it.id == coachId }
        if (removed) {
            seasonRepository.save(season)
        }
    }
}

private fun Coach.toSeasonCoachResponse() = SeasonCoachResponse(
    id = id.toString(),
    name = name,
    sports = sports,
    phone = phone,
    email = email,
)
