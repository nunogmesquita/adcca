package pt.adcca.controller.dto

import java.util.UUID

/** A team a coach (or staff person) belongs to, with what they do there. */
data class CoachTeamResponse(
    val id: UUID,
    val name: String,
    val sport: String,
    val level: String,
    /** Their functions on this team, e.g. TREINADOR_PRINCIPAL or DELEGADO. */
    val functions: List<StaffFunctionResponse>,
)
