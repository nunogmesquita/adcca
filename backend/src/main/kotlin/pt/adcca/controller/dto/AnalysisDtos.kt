package pt.adcca.controller.dto

import java.util.UUID
import pt.adcca.model.RatingValue

/** Minutes trained per tag. Each tag gets the exercise's full minutes, so they never add up to a whole. */
data class TrainedMinutesResponse(
    val sessions: Int,
    val exercises: Int,
    /** Exercises that say what they train. */
    val classified: Int,
    val principles: Map<String, Int>,
    val fundamentos: Map<String, Int>,
)

data class HalfRatingResponse(val eventId: UUID, val half: Int, val ratings: Map<String, RatingValue>)

data class HalfRatingRequest(val ratings: Map<String, RatingValue>? = null)
