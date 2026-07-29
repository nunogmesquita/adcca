package pt.adcca.controller.dto

import com.fasterxml.jackson.annotation.JsonProperty
import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.math.BigDecimal
import java.time.LocalDate

data class CreateColoniaEditionRequest(
    @field:NotBlank(message = "Nome é obrigatório")
    val name: String,

    @field:NotNull(message = "Data de início é obrigatória")
    val startDate: LocalDate,

    @field:NotNull(message = "Data de fim é obrigatória")
    val endDate: LocalDate,

    @field:NotBlank(message = "Época é obrigatória")
    val season: String,

    @field:NotNull(message = "Preço é obrigatório")
    @field:DecimalMin(value = "0.01", message = "Preço deve ser positivo")
    val price: BigDecimal,

    @field:NotNull(message = "Capacidade máxima é obrigatória")
    @field:Min(value = 1, message = "Capacidade mínima é 1")
    val maxCapacity: Int,

    val observations: String? = null,
)

data class UpdateColoniaEditionRequest(
    @field:NotBlank(message = "Nome é obrigatório")
    val name: String,

    @field:NotNull(message = "Data de início é obrigatória")
    val startDate: LocalDate,

    @field:NotNull(message = "Data de fim é obrigatória")
    val endDate: LocalDate,

    @field:NotBlank(message = "Época é obrigatória")
    val season: String,

    @field:NotNull(message = "Preço é obrigatório")
    @field:DecimalMin(value = "0.01", message = "Preço deve ser positivo")
    val price: BigDecimal,

    @field:NotNull(message = "Capacidade máxima é obrigatória")
    @field:Min(value = 1, message = "Capacidade mínima é 1")
    val maxCapacity: Int,

    val observations: String? = null,
)

data class ColoniaEditionResponse(
    val id: String,
    val name: String,
    val startDate: String,
    val endDate: String,
    val season: String,
    val price: BigDecimal,
    val maxCapacity: Int,
    val observations: String?,
    @get:JsonProperty("isOpen")
    val isOpen: Boolean,
    val enrollmentCount: Long,
    val createdAt: String?,
)

data class CreateColoniaEnrollmentRequest(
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

    val schoolYear: String? = null,

    val observations: String? = null,
)

data class ColoniaEnrollmentResponse(
    val id: String,
    val editionId: String,
    val editionName: String,
    val parentId: String,
    val athleteId: String?,
    val childName: String,
    val childBirthDate: String,
    val schoolYear: String?,
    val amount: BigDecimal,
    val billingMonth: String,
    val status: String,
    val observations: String?,
    val createdAt: String?,
)
