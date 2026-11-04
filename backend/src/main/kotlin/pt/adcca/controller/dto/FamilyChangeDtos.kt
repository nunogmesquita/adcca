package pt.adcca.controller.dto

import jakarta.validation.constraints.Size

/** One entry of a family's change history, as the admin parent page lists it. */
data class FamilyChangeResponse(
    val id: String,
    val kind: String,
    val actor: String,
    val athleteId: String?,
    val athleteName: String?,
    val changes: List<FieldChangeResponse>,
    val outOfAgeGroup: Boolean,
    val requestedEmail: String?,
    val note: String?,
    val status: String?,
    val resolutionNote: String?,
    val resolvedBy: String?,
    val seenAt: String?,
    val createdAt: String?,
)

data class RejectEmailChangeRequest(
    @field:Size(max = 500)
    val reason: String? = null,
)

/** A field's old and new value, as text. */
data class FieldChangeResponse(val field: String, val from: String?, val to: String?)
