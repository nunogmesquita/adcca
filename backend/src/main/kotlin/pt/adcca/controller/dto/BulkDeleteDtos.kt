package pt.adcca.controller.dto

import jakarta.validation.constraints.NotEmpty
import jakarta.validation.constraints.Size
import java.util.UUID
import pt.adcca.error.Messages

data class BulkDeleteRequest(
    @field:NotEmpty(message = Messages.BULK_IDS_REQUIRED)
    @field:Size(max = 500)
    val ids: List<UUID>,
)

/** What a bulk delete removed, and why each of the others was left. */
data class BulkDeleteResponse(
    val deleted: List<UUID>,
    val failed: List<BulkDeleteFailure>,
)

data class BulkDeleteFailure(val id: UUID, val message: String)
