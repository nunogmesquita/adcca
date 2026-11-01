package pt.adcca.controller.dto

import jakarta.validation.constraints.DecimalMax
import jakarta.validation.constraints.DecimalMin
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID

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

/** An athlete's growth; without the guardian's declaration it is locked and empty. */
data class GrowthResponse(
    val athleteId: UUID,
    val consent: Boolean,
    /** Whether the guardian lets the club record the parents' heights. */
    val parentHeightsConsent: Boolean,
    val heights: List<MeasurementPoint>,
    val weights: List<MeasurementPoint>,
    val fatherHeight: BigDecimal?,
    val motherHeight: BigDecimal?,
    /** Null for escalões that don't show it. */
    val maturity: MaturityResponse?,
)

data class ParentHeightsRequest(
    @field:DecimalMin("100.0")
    @field:DecimalMax("230.0")
    val fatherHeight: BigDecimal? = null,
    @field:DecimalMin("100.0")
    @field:DecimalMax("230.0")
    val motherHeight: BigDecimal? = null,
)
