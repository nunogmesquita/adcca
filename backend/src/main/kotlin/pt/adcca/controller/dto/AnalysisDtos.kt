package pt.adcca.controller.dto

import java.util.UUID
import pt.adcca.model.RatingValue

/** How many trainings already held had a plan. */
data class TrainedResponse(val sessions: Int)

data class HalfRatingResponse(val eventId: UUID, val half: Int, val ratings: Map<String, RatingValue>)

data class HalfRatingRequest(val ratings: Map<String, RatingValue>? = null)
