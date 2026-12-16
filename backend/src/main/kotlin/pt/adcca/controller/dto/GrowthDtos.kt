package pt.adcca.controller.dto

import jakarta.validation.constraints.DecimalMax
import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Positive
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
import pt.adcca.error.Messages

/** How far a player is towards adult height, or why that can't be said. */
enum class MaturityStatus { ESTIMATED, NO_PARENT_HEIGHTS, NO_MEASUREMENTS, OUT_OF_AGE }

data class MaturityResponse(
    val status: MaturityStatus,
    /** Current height as a share of the predicted adult height. */
    val percentOfAdultHeight: BigDecimal? = null,
    val predictedAdultHeight: BigDecimal? = null,
    /** In the fast-growth band: jump and sprint volume come down. */
    val growthPhase: Boolean = false,
)

data class MeasurementPoint(val date: LocalDate, val value: BigDecimal)

/** An athlete's growth. */
data class GrowthResponse(
    val athleteId: UUID,
    val heights: List<MeasurementPoint>,
    val weights: List<MeasurementPoint>,
    val fatherHeight: BigDecimal?,
    val motherHeight: BigDecimal?,
    /** Null for escalões that don't show it. */
    val maturity: MaturityResponse?,
)

/** Height (cm) and weight (kg) typed by a coach: each one given replaces the athlete's own. */
data class BodyMeasuresRequest(
    @field:Positive(message = Messages.ATHLETE_HEIGHT_POSITIVE)
    @field:Max(value = MAX_HEIGHT_CM, message = Messages.ATHLETE_HEIGHT_MAX)
    val height: Int? = null,
    @field:Positive(message = Messages.ATHLETE_WEIGHT_POSITIVE)
    @field:Max(value = MAX_WEIGHT_KG, message = Messages.ATHLETE_WEIGHT_MAX)
    val weight: Int? = null,
)

/** Above any athlete's: a typo, not a measure. */
private const val MAX_HEIGHT_CM = 250L
private const val MAX_WEIGHT_KG = 200L

data class BodyMeasuresResponse(val height: Int?, val weight: Int?)

data class ParentHeightsRequest(
    @field:DecimalMin("100.0")
    @field:DecimalMax("230.0")
    val fatherHeight: BigDecimal? = null,
    @field:DecimalMin("100.0")
    @field:DecimalMax("230.0")
    val motherHeight: BigDecimal? = null,
)
