package pt.adcca.controller.dto

import jakarta.validation.Valid
import java.util.UUID

/** The athlete's new guardian: an existing parent ([parentId]) or one created now ([newParent]). */
data class ChangeGuardianRequest(
    val parentId: UUID? = null,
    @field:Valid
    val newParent: CreateParentRequest? = null,
    /** A coach who becomes the guardian: their parent record is found, or created from their data. */
    val coachId: UUID? = null,
    /** Their relation to the athlete, needed when a record is created for [coachId]. */
    val relation: String? = null,
)
