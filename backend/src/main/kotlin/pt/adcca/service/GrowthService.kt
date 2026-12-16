package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.BodyMeasuresRequest
import pt.adcca.controller.dto.BodyMeasuresResponse
import pt.adcca.controller.dto.GrowthResponse
import pt.adcca.controller.dto.MeasurementPoint
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Athlete
import pt.adcca.model.AthleteMeasurement
import pt.adcca.model.enums.MeasurementKind
import pt.adcca.repository.AthleteMeasurementRepository
import pt.adcca.repository.AthleteRepository

/** Height and weight over time. */
@Service
class GrowthService(
    private val athleteRepository: AthleteRepository,
    private val measurementRepository: AthleteMeasurementRepository,
) {

    @Transactional(readOnly = true)
    fun growth(athleteId: UUID): GrowthResponse {
        find(athleteId)
        val readings = measurementRepository.findByAthleteIdIn(listOf(athleteId)).sortedBy { it.measuredOn }
        return GrowthResponse(
            athleteId = athleteId,
            heights = points(readings, MeasurementKind.HEIGHT),
            weights = points(readings, MeasurementKind.WEIGHT),
        )
    }

    /** Overwrites the athlete's height and weight with those given; one left out stays. */
    @Transactional
    fun saveBody(athleteId: UUID, request: BodyMeasuresRequest): BodyMeasuresResponse {
        val athlete = find(athleteId)
        request.height?.let { athlete.height = it }
        request.weight?.let { athlete.weight = it }
        athleteRepository.save(athlete)
        return BodyMeasuresResponse(athlete.height, athlete.weight)
    }

    private fun points(readings: List<AthleteMeasurement>, kind: MeasurementKind): List<MeasurementPoint> =
        readings.filter { it.kind == kind }.map { MeasurementPoint(it.measuredOn, it.value) }

    private fun find(athleteId: UUID): Athlete = athleteRepository.findById(athleteId)
        .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }
}
