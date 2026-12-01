package pt.adcca.controller.dto

import com.fasterxml.jackson.annotation.JsonProperty
import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.Email
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Size
import java.math.BigDecimal
import java.time.LocalDate
import pt.adcca.error.Messages

data class CreateColoniasEditionRequest(
    @field:NotBlank(message = Messages.NAME_REQUIRED)
    val name: String,

    @field:NotNull(message = Messages.START_DATE_REQUIRED)
    val startDate: LocalDate,

    @field:NotNull(message = Messages.END_DATE_REQUIRED)
    val endDate: LocalDate,

    @field:NotBlank(message = Messages.SEASON_REQUIRED)
    @field:Size(max = 20)
    val season: String,

    @field:NotNull(message = Messages.PRICE_REQUIRED)
    @field:DecimalMin(value = "0.01", message = Messages.PRICE_POSITIVE)
    val price: BigDecimal,

    @field:Min(value = 1, message = Messages.CAPACITY_MIN)
    val maxCapacity: Int? = null,

    val waitlistEnabled: Boolean? = null,

    @field:Size(max = 2000)
    val observations: String? = null,
)

data class UpdateColoniasEditionRequest(
    @field:NotBlank(message = Messages.NAME_REQUIRED)
    val name: String,

    @field:NotNull(message = Messages.START_DATE_REQUIRED)
    val startDate: LocalDate,

    @field:NotNull(message = Messages.END_DATE_REQUIRED)
    val endDate: LocalDate,

    @field:NotBlank(message = Messages.SEASON_REQUIRED)
    @field:Size(max = 20)
    val season: String,

    @field:NotNull(message = Messages.PRICE_REQUIRED)
    @field:DecimalMin(value = "0.01", message = Messages.PRICE_POSITIVE)
    val price: BigDecimal,

    @field:Min(value = 1, message = Messages.CAPACITY_MIN)
    val maxCapacity: Int? = null,

    val waitlistEnabled: Boolean? = null,

    @field:Size(max = 2000)
    val observations: String? = null,
)

data class ColoniasEditionResponse(
    val id: String,
    val name: String,
    val startDate: String,
    val endDate: String,
    val season: String,
    val price: BigDecimal,
    val maxCapacity: Int?,
    @get:JsonProperty("waitlistEnabled")
    val waitlistEnabled: Boolean,
    val observations: String?,
    @get:JsonProperty("isOpen")
    val isOpen: Boolean,
    val enrollmentCount: Long,
    val createdAt: String?,
)

data class CreateColoniasEnrollmentRequest(
    @field:NotBlank(message = Messages.EDITION_ID_REQUIRED)
    val editionId: String,

    @field:NotBlank(message = Messages.PARENT_ID_REQUIRED)
    val parentId: String,

    val athleteId: String? = null,

    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    val childName: String,

    @field:NotNull(message = Messages.BIRTH_DATE_REQUIRED)
    val childBirthDate: LocalDate,

    @field:Size(max = 50)
    val schoolYear: String? = null,

    @field:Size(max = 2000)
    val observations: String? = null,
)

/**
 * Public colónias sign-up. Either [athleteId] (an existing athlete, which requires the parent's
 * email verification token) or the parent's details (a new child) identify who is enrolling.
 */
data class PublicColoniasEnrollmentRequest(
    @field:NotBlank(message = Messages.EDITION_ID_REQUIRED)
    val editionId: String,

    val athleteId: String? = null,

    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    val childName: String,

    @field:NotNull(message = Messages.BIRTH_DATE_REQUIRED)
    val childBirthDate: LocalDate,

    @field:Size(max = 50)
    val schoolYear: String? = null,

    @field:Size(max = 2000)
    val observations: String? = null,

    @field:Size(max = 255)
    val parentName: String? = null,

    @field:Email
    @field:Size(max = 255)
    val parentEmail: String? = null,

    // The same Portuguese mobile the enrolment form takes; the column holds nine digits.
    @field:Pattern(regexp = "^$|^9\\d{8}$", message = Messages.PHONE_INVALID)
    val parentPhone: String? = null,
)

data class UpdateColoniasEnrollmentRequest(
    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    val childName: String,

    @field:NotNull(message = Messages.BIRTH_DATE_REQUIRED)
    val childBirthDate: LocalDate,

    @field:Size(max = 50)
    val schoolYear: String? = null,

    @field:Size(max = 2000)
    val observations: String? = null,
)

data class ColoniasEnrollmentResponse(
    val id: String,
    val editionId: String,
    val editionName: String,
    val parentId: String,
    val parentName: String,
    val parentEmail: String,
    val athleteId: String?,
    val childName: String,
    val childBirthDate: String,
    val schoolYear: String?,
    val amount: BigDecimal,
    val billingMonth: String,
    val status: String,
    @get:JsonProperty("waitlisted")
    val waitlisted: Boolean,
    val observations: String?,
    val createdAt: String?,
    /** Not 0 when billing the place failed: the admin bills it again. */
    val billingToSettle: BigDecimal = BigDecimal.ZERO,
)
