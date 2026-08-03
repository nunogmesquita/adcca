package pt.adcca.controller.dto

import com.fasterxml.jackson.annotation.JsonProperty
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import pt.adcca.error.Messages
import java.time.LocalDate

data class CreateFeeSuspensionRequest(
    val parentId: String? = null,
    val athleteId: String? = null,
    val enrollmentId: String? = null,

    @field:NotNull(message = Messages.START_DATE_REQUIRED)
    val startDate: LocalDate,

    val endDate: LocalDate? = null,

    @field:NotBlank(message = Messages.REASON_REQUIRED)
    @field:Size(max = 500)
    val reason: String,
)

data class EndFeeSuspensionRequest(
    val endDate: LocalDate? = null,
)

data class FeeSuspensionResponse(
    val id: String,
    val parentId: String?,
    val parentName: String?,
    val athleteId: String?,
    val athleteName: String?,
    val enrollmentId: String?,
    val enrollmentLabel: String?,
    val startDate: String,
    val endDate: String?,
    val reason: String,
    @get:JsonProperty("isActive")
    val isActive: Boolean,
    val createdAt: String?,
)
