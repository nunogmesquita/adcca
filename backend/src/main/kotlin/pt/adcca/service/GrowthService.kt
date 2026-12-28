package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.BodyMeasuresRequest
import pt.adcca.controller.dto.BodyMeasuresResponse
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Athlete
import pt.adcca.repository.AthleteRepository

/** An athlete's height and weight. */
@Service
class GrowthService(
    private val athleteRepository: AthleteRepository,
) {

    /** Overwrites the athlete's height and weight with those given; one left out stays. */
    @Transactional
    fun saveBody(athleteId: UUID, request: BodyMeasuresRequest): BodyMeasuresResponse {
        val athlete = find(athleteId)
        request.height?.let { athlete.height = it }
        request.weight?.let { athlete.weight = it }
        athleteRepository.save(athlete)
        return BodyMeasuresResponse(athlete.height, athlete.weight)
    }

    private fun find(athleteId: UUID): Athlete = athleteRepository.findById(athleteId)
        .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }
}
