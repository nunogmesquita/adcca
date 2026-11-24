package pt.adcca.controller.dto

import com.fasterxml.jackson.annotation.JsonProperty
import jakarta.validation.Valid
import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.math.BigDecimal
import java.time.LocalDate
import pt.adcca.error.Messages

// --- Edition DTOs ---

data class CreateFeriasDesportivasEditionRequest(
    @field:NotBlank(message = Messages.NAME_REQUIRED)
    val name: String,

    @field:NotBlank(message = Messages.FERIAS_TYPE_REQUIRED)
    val type: String,

    @field:NotNull(message = Messages.START_DATE_REQUIRED)
    val startDate: LocalDate,

    @field:NotNull(message = Messages.END_DATE_REQUIRED)
    val endDate: LocalDate,

    @field:NotBlank(message = Messages.SEASON_REQUIRED)
    val season: String,

    @field:Size(max = 2000)
    val observations: String? = null,

    @field:Min(value = 1, message = Messages.CAPACITY_MIN)
    val maxCapacity: Int? = null,

    val waitlistEnabled: Boolean? = null,

    val tiers: List<@Valid PriceTierDto> = emptyList(),

    val pricePerDayAthlete: BigDecimal? = null,

    val pricePerDayNonAthlete: BigDecimal? = null,

    val pricePerWeekAthlete: BigDecimal? = null,

    val pricePerWeekNonAthlete: BigDecimal? = null,

    val dailyPrograms: List<DailyProgramDto>? = null,
)

data class UpdateFeriasDesportivasEditionRequest(
    @field:NotBlank(message = Messages.NAME_REQUIRED)
    val name: String,

    @field:NotNull(message = Messages.START_DATE_REQUIRED)
    val startDate: LocalDate,

    @field:NotNull(message = Messages.END_DATE_REQUIRED)
    val endDate: LocalDate,

    @field:NotBlank(message = Messages.SEASON_REQUIRED)
    val season: String,

    @field:Size(max = 2000)
    val observations: String? = null,

    @field:Min(value = 1, message = Messages.CAPACITY_MIN)
    val maxCapacity: Int? = null,

    val waitlistEnabled: Boolean? = null,

    val tiers: List<@Valid PriceTierDto> = emptyList(),

    val pricePerDayAthlete: BigDecimal? = null,

    val pricePerDayNonAthlete: BigDecimal? = null,

    val pricePerWeekAthlete: BigDecimal? = null,

    val pricePerWeekNonAthlete: BigDecimal? = null,

    val dailyPrograms: List<DailyProgramDto>? = null,
)

data class PriceTierDto(
    @field:NotBlank(message = Messages.FERIAS_TIER_LABEL_REQUIRED)
    val label: String,

    @field:NotNull(message = Messages.FERIAS_TIER_PRICE_ATHLETE_REQUIRED)
    @field:DecimalMin(value = "0.01", message = Messages.PRICE_POSITIVE)
    val priceAthlete: BigDecimal,

    @field:NotNull(message = Messages.FERIAS_TIER_PRICE_NON_ATHLETE_REQUIRED)
    @field:DecimalMin(value = "0.01", message = Messages.PRICE_POSITIVE)
    val priceNonAthlete: BigDecimal,

    @field:NotBlank(message = Messages.FERIAS_TIER_UNIT_REQUIRED)
    val unit: String,
)

data class DailyProgramDto(
    val date: LocalDate,
    val programName: String? = null,
)

data class FeriasDesportivasEditionResponse(
    val id: String,
    val name: String,
    val type: String,
    val startDate: String,
    val endDate: String,
    val season: String,
    @field:Size(max = 2000)
    val observations: String?,
    val maxCapacity: Int?,
    @get:JsonProperty("waitlistEnabled")
    val waitlistEnabled: Boolean,
    @get:JsonProperty("isOpen")
    val isOpen: Boolean,
    val enrollmentCount: Long,
    val tiers: List<PriceTierResponse>,
    val pricePerDayAthlete: BigDecimal?,
    val pricePerDayNonAthlete: BigDecimal?,
    val pricePerWeekAthlete: BigDecimal?,
    val pricePerWeekNonAthlete: BigDecimal?,
    val dailyPrograms: List<DailyProgramResponse>,
    val createdAt: String?,
)

data class PriceTierResponse(
    val id: String,
    val label: String,
    val priceAthlete: BigDecimal,
    val priceNonAthlete: BigDecimal,
    val unit: String,
)

data class DailyProgramResponse(
    val id: String,
    val date: String,
    val programName: String?,
)

// --- Enrollment DTOs ---

data class CreateFeriasDesportivasEnrollmentRequest(
    @field:NotBlank(message = Messages.EDITION_ID_REQUIRED)
    val editionId: String,

    val parentId: String? = null,

    val athleteId: String? = null,

    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    val childName: String,

    @field:NotNull(message = Messages.BIRTH_DATE_REQUIRED)
    val childBirthDate: LocalDate,

    val isAdccaAthlete: Boolean = false,

    val selectedTiers: List<TierSelectionDto>? = null,

    val selectedDays: List<LocalDate>? = null,

    @field:Size(max = 2000)
    val observations: String? = null,

    val parentName: String? = null,
    val parentEmail: String? = null,
    val parentPhone: String? = null,
)

data class PublicFeriasDesportivasEnrollmentRequest(
    @field:NotBlank(message = Messages.EDITION_ID_REQUIRED)
    val editionId: String,

    val athleteId: String? = null,

    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    val childName: String,

    @field:NotNull(message = Messages.BIRTH_DATE_REQUIRED)
    val childBirthDate: LocalDate,

    val selectedTiers: List<@Valid TierSelectionDto>? = null,

    val selectedDays: List<LocalDate>? = null,

    @field:Size(max = 2000)
    val observations: String? = null,

    val parentName: String? = null,

    val parentEmail: String? = null,

    val parentPhone: String? = null,
)

data class TierSelectionDto(
    @field:NotBlank(message = Messages.FERIAS_TIER_ID_REQUIRED)
    val tierId: String,

    @field:Min(value = 1, message = Messages.CAPACITY_MIN)
    val quantity: Int = 1,
)

data class FeriasDesportivasEnrollmentResponse(
    val id: String,
    val editionId: String,
    val editionName: String,
    val parentId: String,
    val parentName: String,
    val parentEmail: String,
    val athleteId: String?,
    val childName: String,
    val childBirthDate: String,
    @get:JsonProperty("isAdccaAthlete")
    val isAdccaAthlete: Boolean,
    val selectedTiers: List<SelectedTierResponse>,
    val selectedDays: List<String>,
    val totalAmount: BigDecimal,
    val billingMonth: String,
    val status: String,
    @get:JsonProperty("waitlisted")
    val waitlisted: Boolean,
    @field:Size(max = 2000)
    val observations: String?,
    val createdAt: String?,
)

data class UpdateFeriasDesportivasEnrollmentRequest(
    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    val childName: String,

    @field:NotNull(message = Messages.BIRTH_DATE_REQUIRED)
    val childBirthDate: LocalDate,

    val isAdccaAthlete: Boolean = false,

    @field:Size(max = 2000)
    val observations: String? = null,
)

data class SelectedTierResponse(
    val tierId: String,
    val label: String,
    val quantity: Int,
    val unitPrice: BigDecimal,
)
