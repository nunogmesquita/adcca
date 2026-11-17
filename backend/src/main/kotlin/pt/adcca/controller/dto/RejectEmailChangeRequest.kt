package pt.adcca.controller.dto

import jakarta.validation.constraints.Size

data class RejectEmailChangeRequest(
    @field:Size(max = 500)
    val reason: String? = null,
)
