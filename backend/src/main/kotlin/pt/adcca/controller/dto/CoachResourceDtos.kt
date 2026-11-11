package pt.adcca.controller.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Positive
import jakarta.validation.constraints.Size
import java.time.Instant
import java.util.UUID
import pt.adcca.error.Messages
import pt.adcca.model.enums.CoachResourceCategory
import pt.adcca.model.enums.CoachResourceKind

data class CoachResourceRequest(
    @field:NotBlank(message = Messages.COACH_RESOURCE_TITLE_REQUIRED)
    @field:Size(max = 200)
    val title: String = "",

    val category: CoachResourceCategory,

    val kind: CoachResourceKind,

    @field:Size(max = 160)
    val source: String? = null,

    /** The link of a LINK or VIDEO. */
    @field:Size(max = 2000)
    val url: String? = null,

    /** The confirmed upload of a PDF. */
    val documentId: UUID? = null,
)

data class CoachResourceResponse(
    val id: UUID,
    val title: String,
    val category: CoachResourceCategory,
    val kind: CoachResourceKind,
    val source: String?,
    /** Where it opens; for a PDF a signed link that expires. */
    val url: String?,
    val authorName: String?,
    /** Whether the viewer may edit, replace or remove it: any coach or admin. */
    val canManage: Boolean,
    val createdAt: Instant,
)

data class RequestCoachResourceUploadRequest(
    @field:NotBlank
    @field:Size(max = 255)
    val fileName: String = "",

    @field:Pattern(regexp = "^application/pdf$", message = Messages.DOCUMENT_CONTENT_TYPE_INVALID)
    val contentType: String = "",

    @field:Positive
    val fileSize: Long = 0,
)
