package pt.adcca.controller.dto

import jakarta.validation.constraints.NotBlank
import pt.adcca.error.Messages

/** Request to assign a coach to a season. */
data class AssignSeasonCoachRequest(
    @field:NotBlank(message = Messages.COACH_ID_REQUIRED)
    val coachId: String,
)

/** A coach assigned to a season (summary view for the assignment panel). */
data class SeasonCoachResponse(
    val id: String,
    val name: String,
    val sports: List<String>,
    val phone: String?,
    val email: String?,
)
