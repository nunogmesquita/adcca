package pt.adcca.controller.dto

import jakarta.validation.Valid
import java.util.UUID

/** The athlete's new guardian: an existing parent ([parentId]) or one created now ([newParent]). */
data class ChangeGuardianRequest(
    val parentId: UUID? = null,
    @field:Valid
    val newParent: CreateParentRequest? = null,
)
