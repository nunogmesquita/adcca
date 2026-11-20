package pt.adcca.controller.dto

import jakarta.validation.Valid
import java.time.Instant
import java.util.UUID

/** An existing parent record ([parentId]) or a new person ([newParent]); a known email reuses its record. */
data class AddCoGuardianRequest(
    val parentId: UUID? = null,
    @field:Valid
    val newParent: CreateParentRequest? = null,
)

data class CoGuardianResponse(
    val parentId: UUID,
    val name: String,
    val email: String,
    val phone: String?,
    val relation: String,
    val addedAt: Instant?,
    val addedBy: String?,
)
