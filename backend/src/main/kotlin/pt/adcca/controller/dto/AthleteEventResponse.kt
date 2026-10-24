package pt.adcca.controller.dto

import pt.adcca.model.AthleteEvent

/** One entry of an athlete's lifecycle history ("Histórico"). */
data class AthleteEventResponse(
    val type: String,
    val reason: String?,
    val actor: String,
    val details: Map<String, String?>?,
    val createdAt: String,
)

fun AthleteEvent.toResponse() = AthleteEventResponse(
    type = type.name,
    reason = reason?.name,
    actor = actor,
    details = details,
    createdAt = createdAt.toString(),
)
