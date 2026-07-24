package pt.adcca.controller.dto

import jakarta.validation.Valid
import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotEmpty
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Past
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Positive
import jakarta.validation.constraints.Size
import java.time.LocalDate

data class CreateEnrollmentRequest(

    @field:Valid
    @field:NotNull(message = "Dados do atleta são obrigatórios")
    var athlete: AthleteRequest,

    @field:Valid
    @field:NotNull(message = "Dados do encarregado de educação são obrigatórios")
    var parent: ParentRequest,

    @field:NotEmpty(message = "Deve selecionar pelo menos uma atividade")
    @field:Valid
    val selections: List<ActivitySelectionRequest>,

    @field:NotNull(message = "Informação sobre irmãos é obrigatória")
    var hasSibling: Boolean,

    @field:NotNull(message = "Informação sobre filho de treinador é obrigatória")
    var isCoachChild: Boolean,

    @field:NotNull(message = "Consentimento de cancelamento é obrigatório")
    var consentCancel: Boolean,

    @field:NotNull(message = "Consentimento de dados é obrigatório")
    var consentData: Boolean,

    val consentImage: Boolean? = null,

    @field:Size(max = 2000)
    val observations: String? = null,
)

data class AthleteRequest(

    @field:NotBlank(message = "Nome do atleta é obrigatório")
    @field:Size(max = 255)
    val name: String,

    @field:NotNull(message = "Data de nascimento é obrigatória")
    @field:Past(message = "Data de nascimento deve ser no passado")
    var birthDate: LocalDate,

    @field:NotBlank(message = "Género é obrigatório")
    @field:Pattern(regexp = "^[MF]$", message = "Género deve ser M ou F")
    val gender: String,

    @field:NotBlank(message = "Ano escolar é obrigatório")
    @field:Size(max = 50)
    val schoolYear: String,

    @field:Size(max = 9)
    @field:Pattern(regexp = "^$|^[1-9]\\d{8}$", message = "NIF inválido")
    val nif: String? = null,

    @field:Size(max = 13)
    @field:Pattern(regexp = "^$|^\\d{8}\\s?[A-Z0-9]{4}$", message = "N.º CC inválido")
    val cc: String? = null,

    val ccValidity: LocalDate? = null,

    @field:Size(max = 11)
    @field:Pattern(regexp = "^$|^\\d{11}$", message = "NISS inválido")
    val niss: String? = null,

    @field:Size(max = 9)
    @field:Pattern(regexp = "^$|^\\d{9}$", message = "N.º de saúde inválido")
    val healthNumber: String? = null,

    @field:Size(max = 255)
    val address: String? = null,

    @field:Size(max = 10)
    @field:Pattern(regexp = "^$|^\\d{4}-\\d{3}$", message = "Código postal inválido")
    val zipCode: String? = null,

    @field:Size(max = 100)
    val city: String? = null,

    @field:Size(max = 9)
    @field:Pattern(regexp = "^$|^9\\d{8}$", message = "Contacto inválido")
    val phone: String? = null,

    @field:Positive(message = "Altura deve ser positiva")
    val height: Int? = null,

    @field:Positive(message = "Peso deve ser positivo")
    val weight: Int? = null,

    @field:NotNull(message = "Informação sobre aluno das Caldinhas é obrigatória")
    var isCaldinhasStudent: Boolean,
)

data class ParentRequest(

    @field:NotBlank(message = "Nome do encarregado é obrigatório")
    @field:Size(max = 255)
    val name: String,

    @field:NotBlank(message = "Email é obrigatório")
    @field:Email(message = "Email inválido")
    @field:Size(max = 255)
    val email: String,

    @field:NotBlank(message = "Contacto é obrigatório")
    @field:Pattern(regexp = "^9\\d{8}$", message = "Contacto inválido")
    val phone: String,

    @field:Size(max = 9)
    @field:Pattern(regexp = "^$|^[1-9]\\d{8}$", message = "NIF inválido")
    val nif: String? = null,

    @field:Size(max = 13)
    @field:Pattern(regexp = "^$|^\\d{8}\\s?[A-Z0-9]{4}$", message = "N.º CC inválido")
    val cc: String? = null,

    val ccValidity: LocalDate? = null,

    @field:NotBlank(message = "Grau de parentesco é obrigatório")
    @field:Pattern(regexp = "^(PAI|MAE|TUTOR|OUTRO)$", message = "Grau de parentesco inválido")
    val relation: String,

    @field:NotNull(message = "Consentimento WhatsApp é obrigatório")
    var whatsAppConsent: Boolean,
)

data class ActivitySelectionRequest(
    @field:NotBlank(message = "Modalidade é obrigatória")
    val sport: String,

    @field:NotBlank(message = "Escalão é obrigatório")
    val level: String,
)

data class EnrollmentSubmissionResponse(
    val submissionId: String,
    val athleteId: String,
    val parentId: String,
    val enrollmentCount: Int,
    val athleteName: String,
)
