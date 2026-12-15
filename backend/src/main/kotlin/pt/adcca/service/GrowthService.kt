package pt.adcca.service

import java.math.BigDecimal
import java.math.RoundingMode
import java.time.temporal.ChronoUnit
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.BodyMeasuresRequest
import pt.adcca.controller.dto.BodyMeasuresResponse
import pt.adcca.controller.dto.GrowthResponse
import pt.adcca.controller.dto.MaturityResponse
import pt.adcca.controller.dto.MaturityStatus
import pt.adcca.controller.dto.MeasurementPoint
import pt.adcca.controller.dto.ParentHeightsRequest
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Athlete
import pt.adcca.model.AthleteMeasurement
import pt.adcca.model.AthleteParentHeights
import pt.adcca.model.enums.MeasurementKind
import pt.adcca.repository.AthleteMeasurementRepository
import pt.adcca.repository.AthleteParentHeightsRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.TeamRepository

/** Height and weight over time and, from U13, how far a player is towards adult height. */
@Service
class GrowthService(
    private val athleteRepository: AthleteRepository,
    private val measurementRepository: AthleteMeasurementRepository,
    private val parentHeightsRepository: AthleteParentHeightsRepository,
    private val teamRepository: TeamRepository,
) {

    @Transactional(readOnly = true)
    fun growth(athleteId: UUID): GrowthResponse {
        val athlete = find(athleteId)
        val readings = measurementRepository.findByAthleteIdIn(listOf(athleteId)).sortedBy { it.measuredOn }
        val parents = parentHeightsRepository.findByAthleteId(athleteId)
        return GrowthResponse(
            athleteId = athleteId,
            heights = points(readings, MeasurementKind.HEIGHT),
            weights = points(readings, MeasurementKind.WEIGHT),
            fatherHeight = parents?.fatherHeight,
            motherHeight = parents?.motherHeight,
            maturity = maturity(listOf(athlete))[athleteId].takeIf { showsMaturity(athleteId) },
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

    /** The parents' heights of an athlete, used to estimate the final height. */
    @Transactional
    fun saveParentHeights(athleteId: UUID, coachId: UUID?, request: ParentHeightsRequest): GrowthResponse {
        find(athleteId)
        val heights = parentHeightsRepository.findByAthleteId(athleteId) ?: AthleteParentHeights(athleteId)
        heights.fatherHeight = request.fatherHeight
        heights.motherHeight = request.motherHeight
        heights.updatedBy = coachId
        parentHeightsRepository.save(heights)
        return growth(athleteId)
    }

    @Transactional(readOnly = true)
    fun maturity(athletes: List<Athlete>): Map<UUID, MaturityResponse> {
        val ids = athletes.map { it.id!! }
        val readings = measurementRepository.findByAthleteIdIn(ids).groupBy { it.athleteId }
        val parents = parentHeightsRepository.findByAthleteIdIn(ids).associateBy { it.athleteId }
        return athletes.associate { athlete ->
            athlete.id!! to estimate(athlete, readings[athlete.id].orEmpty(), parents[athlete.id])
        }
    }

    private fun estimate(
        athlete: Athlete,
        readings: List<AthleteMeasurement>,
        parents: AthleteParentHeights?,
    ): MaturityResponse {
        val height = latest(readings, MeasurementKind.HEIGHT)
        val weight = latest(readings, MeasurementKind.WEIGHT)
        val father = parents?.fatherHeight
        val mother = parents?.motherHeight
        return when {
            height == null || weight == null -> MaturityResponse(MaturityStatus.NO_MEASUREMENTS)
            father == null || mother == null -> MaturityResponse(MaturityStatus.NO_PARENT_HEIGHTS)
            else -> predicted(athlete, height, weight, father, mother)
        }
    }

    private fun predicted(
        athlete: Athlete,
        height: AthleteMeasurement,
        weight: AthleteMeasurement,
        father: BigDecimal,
        mother: BigDecimal,
    ): MaturityResponse {
        val age = ChronoUnit.DAYS.between(athlete.birthDate, height.measuredOn) / DAYS_PER_YEAR
        val adult = KhamisRoche.predictAdultHeight(
            athlete.gender,
            age,
            height.value.toDouble(),
            weight.value.toDouble(),
            father.toDouble(),
            mother.toDouble(),
        ) ?: return MaturityResponse(MaturityStatus.OUT_OF_AGE)
        val percent = minOf(height.value.toDouble() / adult * PERCENT, PERCENT)
        return MaturityResponse(
            status = MaturityStatus.ESTIMATED,
            percentOfAdultHeight = BigDecimal(percent).setScale(1, RoundingMode.HALF_UP),
            predictedAdultHeight = BigDecimal(adult).setScale(1, RoundingMode.HALF_UP),
            growthPhase = percent >= GROWTH_PHASE_FROM && percent < GROWTH_PHASE_TO,
        )
    }

    /** Follows the athlete's latest team, like the load numbers. */
    private fun showsMaturity(athleteId: UUID): Boolean =
        teamRepository.findByAthleteId(athleteId).maxByOrNull { it.activity.season }
            ?.let { TeamFeatures.of(it).maturity } == true

    private fun latest(readings: List<AthleteMeasurement>, kind: MeasurementKind): AthleteMeasurement? =
        readings.filter { it.kind == kind }.maxWithOrNull(compareBy({ it.measuredOn }, { it.createdAt }))

    private fun points(readings: List<AthleteMeasurement>, kind: MeasurementKind): List<MeasurementPoint> =
        readings.filter { it.kind == kind }.map { MeasurementPoint(it.measuredOn, it.value) }

    private fun find(athleteId: UUID): Athlete = athleteRepository.findById(athleteId)
        .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }

    private companion object {
        const val DAYS_PER_YEAR = 365.25
        const val PERCENT = 100.0

        /** The band usually read as the growth spurt; a practice convention, not a diagnosis. */
        const val GROWTH_PHASE_FROM = 88.0
        const val GROWTH_PHASE_TO = 95.0
    }
}
