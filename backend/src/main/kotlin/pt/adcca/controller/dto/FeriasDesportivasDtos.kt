package pt.adcca.controller.dto

import com.fasterxml.jackson.annotation.JsonProperty
import jakarta.validation.Valid
import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotEmpty
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.math.BigDecimal
import java.time.LocalDate

// --- Edition DTOs ---

data class CreateFeriasDesportivasEditionRequest(
    @field:NotBlank(message = "Nome é obrigatório")
    val name: String,

    @field:NotBlank(message = "Tipo é obrigatório")
    val type: String,

    @field:NotNull(message = "Data de início é obrigatória")
    val startDate: LocalDate,

    @field:NotNull(message = "Data de fim é obrigatória")
    val endDate: LocalDate,

    @field:NotBlank(message = "Época é obrigatória")
    val season: String,

    val observations: String? = null,

    @field:Min(value = 1, message = "Capacidade mínima é 1")
    val maxCapacity: Int? = null,

    @field:NotEmpty(message = "Deve definir pelo menos um escalão de preço")
    @field:Valid
    val tiers: List<PriceTierDto>,
)

data class UpdateFeriasDesportivasEditionRequest(
    @field:NotBlank(message = "Nome é obrigatório")
    val name: String,

    @field:NotNull(message = "Data de início é obrigatória")
    val startDate: LocalDate,

    @field:NotNull(message = "Data de fim é obrigatória")
    val endDate: LocalDate,

    @field:NotBlank(message = "Época é obrigatória")
    val season: String,

    val observations: String? = null,

    @field:Min(value = 1, message = "Capacidade mínima é 1")
    val maxCapacity: Int? = null,

    @field:NotEmpty(message = "Deve definir pelo menos um escalão de preço")
    @field:Valid
    val tiers: List<PriceTierDto>,
)

data class PriceTierDto(
    @field:NotBlank(message = "Etiqueta é obrigatória")
    val label: String,

    @field:NotNull(message = "Preço atleta é obrigatório")
    @field:DecimalMin(value = "0.01", message = "Preço deve ser positivo")
    val priceAthlete: BigDecimal,

    @field:NotNull(message = "Preço não-atleta é obrigatório")
    @field:DecimalMin(value = "0.01", message = "Preço deve ser positivo")
    val priceNonAthlete: BigDecimal,

    @field:NotBlank(message = "Unidade é obrigatória")
    val unit: String,
)

data class FeriasDesportivasEditionResponse(
    val id: String,
    val name: String,
    val type: String,
    val startDate: String,
    val endDate: String,
    val season: String,
    val observations: String?,
    val maxCapacity: Int?,
    @get:JsonProperty("isOpen")
    val isOpen: Boolean,
    val enrollmentCount: Long,
    val tiers: List<PriceTierResponse>,
    val createdAt: String?,
)

data class PriceTierResponse(
    val id: String,
    val label: String,
    val priceAthlete: BigDecimal,
    val priceNonAthlete: BigDecimal,
    val unit: String,
)

// --- Enrollment DTOs ---

data class CreateFeriasDesportivasEnrollmentRequest(
    @field:NotBlank(message = "ID da edição é obrigatório")
    val editionId: String,

    @field:NotBlank(message = "ID do encarregado é obrigatório")
    val parentId: String,

    val athleteId: String? = null,

    @field:NotBlank(message = "Nome da criança é obrigatório")
    @field:Size(max = 255)
    val childName: String,

    @field:NotNull(message = "Data de nascimento é obrigatória")
    val childBirthDate: LocalDate,

    val isAdccaAthlete: Boolean = false,

    @field:NotEmpty(message = "Deve selecionar pelo menos um período")
    val selectedTiers: List<TierSelectionDto>,

    val observations: String? = null,
)

data class TierSelectionDto(
    @field:NotBlank(message = "ID do período é obrigatório")
    val tierId: String,

    @field:Min(value = 1, message = "Quantidade mínima é 1")
    val quantity: Int = 1,
)

data class FeriasDesportivasEnrollmentResponse(
    val id: String,
    val editionId: String,
    val editionName: String,
    val parentId: String,
    val athleteId: String?,
    val childName: String,
    val childBirthDate: String,
    @get:JsonProperty("isAdccaAthlete")
    val isAdccaAthlete: Boolean,
    val selectedTiers: List<SelectedTierResponse>,
    val totalAmount: BigDecimal,
    val billingMonth: String,
    val status: String,
    val observations: String?,
    val createdAt: String?,
)

data class SelectedTierResponse(
    val tierId: String,
    val label: String,
    val quantity: Int,
    val unitPrice: BigDecimal,
)
