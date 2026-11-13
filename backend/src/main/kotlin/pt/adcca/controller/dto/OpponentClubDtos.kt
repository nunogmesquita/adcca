package pt.adcca.controller.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Positive
import jakarta.validation.constraints.Size
import java.time.Instant
import java.util.UUID

data class OpponentClubRequest(
    @field:Size(max = 120)
    val name: String? = null,
    @field:Size(max = 160)
    val pavilionName: String? = null,
    @field:Size(max = 500)
    val pavilionMapsUrl: String? = null,
)

data class OpponentClubResponse(
    val id: UUID,
    val name: String,
    /** Up to two letters for the badge shown when there is no crest. */
    val initials: String,
    val crestUrl: String?,
    val pavilionName: String?,
    val pavilionMapsUrl: String?,
    val games: Long,
    val updatedByName: String?,
    val updatedAt: Instant?,
)

data class MergeClubsRequest(val intoId: UUID? = null)

data class ClubCrestUploadRequest(
    @field:NotBlank
    @field:Size(max = 255)
    val fileName: String = "",

    @field:Pattern(regexp = "^(image/jpeg|image/png|image/webp)$")
    val contentType: String = "",

    @field:Positive
    val fileSize: Long = 0,
)
