package pt.adcca.service

import java.math.BigDecimal
import java.math.RoundingMode
import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.BusinessTime
import pt.adcca.model.Athlete
import pt.adcca.model.AthleteMeasurement
import pt.adcca.model.enums.MeasurementKind
import pt.adcca.model.enums.MeasurementSource
import pt.adcca.repository.AthleteMeasurementRepository
import pt.adcca.repository.AthleteRepository

/**
 * Height and weight over time, with the athlete's own record always showing the latest reading.
 * A coach's assessment and an enrollment or admin edit both end up here, so there is one history.
 */
@Service
class AthleteMeasurementService(
    private val measurementRepository: AthleteMeasurementRepository,
    private val athleteRepository: AthleteRepository,
) {

    /** Records a reading; the athlete shows it if it is the latest. */
    @Transactional
    fun record(
        athlete: Athlete,
        kind: MeasurementKind,
        value: BigDecimal,
        on: LocalDate,
        source: MeasurementSource,
        coachId: UUID?,
    ) {
        measurementRepository.save(AthleteMeasurement(athlete.id!!, kind, value, on, source, coachId))
        measurementRepository.flush()
        showLatest(athlete, kind)
    }

    /**
     * A coach's reading for a day: saving the same assessment again corrects that day's reading
     * instead of adding another.
     */
    @Transactional
    fun upsertForDay(athlete: Athlete, kind: MeasurementKind, value: BigDecimal, on: LocalDate, coachId: UUID) {
        val existing = measurementRepository.findByAthleteIdAndKindOrderByMeasuredOnDescCreatedAtDesc(
            athlete.id!!,
            kind,
        )
            .firstOrNull { it.measuredOn == on && it.source == MeasurementSource.COACH }
        if (existing == null) {
            record(athlete, kind, value, on, MeasurementSource.COACH, coachId)
        } else if (existing.value.compareTo(value) != 0) {
            existing.value = value
            measurementRepository.saveAndFlush(existing)
            showLatest(athlete, kind)
        }
    }

    /**
     * After the athlete's own height or weight were typed on a form: adds a reading when the value
     * is not the one already on record, so the history keeps up with the athlete.
     */
    @Transactional
    fun reconcile(athlete: Athlete) {
        for (kind in MeasurementKind.entries) {
            val current = current(athlete, kind) ?: continue
            // The form holds whole numbers: a reading of 158,4 is not a new 158.
            if (latest(athlete.id!!, kind)?.value?.let(::whole) != current) {
                measurementRepository.save(
                    AthleteMeasurement(
                        athlete.id!!,
                        kind,
                        BigDecimal(current),
                        BusinessTime.today(),
                        MeasurementSource.ENROLLMENT,
                    ),
                )
            }
        }
    }

    @Transactional(readOnly = true)
    fun history(athleteId: UUID, kind: MeasurementKind): List<AthleteMeasurement> =
        measurementRepository.findByAthleteIdAndKindOrderByMeasuredOnDescCreatedAtDesc(athleteId, kind)

    private fun showLatest(athlete: Athlete, kind: MeasurementKind) {
        val latest = latest(athlete.id!!, kind)?.value?.let(::whole) ?: return
        when (kind) {
            MeasurementKind.HEIGHT -> athlete.height = latest
            MeasurementKind.WEIGHT -> athlete.weight = latest
        }
        athleteRepository.save(athlete)
    }

    private fun whole(value: BigDecimal): Int = value.setScale(0, RoundingMode.HALF_UP).toInt()

    private fun latest(athleteId: UUID, kind: MeasurementKind): AthleteMeasurement? =
        measurementRepository.findByAthleteIdAndKindOrderByMeasuredOnDescCreatedAtDesc(athleteId, kind).firstOrNull()

    private fun current(athlete: Athlete, kind: MeasurementKind): Int? = when (kind) {
        MeasurementKind.HEIGHT -> athlete.height
        MeasurementKind.WEIGHT -> athlete.weight
    }
}
