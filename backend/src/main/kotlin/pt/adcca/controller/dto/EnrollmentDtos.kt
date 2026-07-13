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
    val athlete: AthleteRequest,

    @field:Valid
    @field:NotNull(message = "Dados do encarregado de educação são obrigatórios")
    val parent: ParentRequest,

    @field:NotEmpty(message = "Deve selecionar pelo menos uma atividade")
    val activityIds: List<String>,

    @field:NotNull(message = "Informação sobre irmãos é obrigatória")
    val hasSibling: Boolean,

    @field:Size(max = 255)
    val siblingName: String? = null,

    @field:NotNull(message = "Informação sobre filho de treinador é obrigatória")
    val isCoachChild: Boolean,

    @field:NotNull(message = "Consentimento de cancelamento é obrigatório")
    val consentCancel: Boolean,

    @field:NotNull(message = "Consentimento de dados é obrigatório")
    val consentData: Boolean,

    val consentImage: Boolean = false,

    @field:Size(max = 2000)
    val observations: String? = null,
)

data class AthleteRequest(

    @field:NotBlank(message = "Nome do atleta é obrigatório")
    @field:Size(max = 255)
    val name: String,

    @field:NotNull(message = "Data de nascimento é obrigatória")
    @field:Past(message = "Data de nascimento deve ser no passado")
    val birthDate: LocalDate,

    @field:NotBlank(message = "Género é obrigatório")
    @field:Pattern(regexp = "^[MF]$", message = "Género deve ser M ou F")
    val gender: String,

    @field:NotBlank(message = "Ano escolar é obrigatório")
    @field:Size(max = 50)
    val schoolYear: String,

    @field:Size(max = 9)
    @field:Pattern(regexp = "^$|^[1-9]\\d{8}$", message = "NIF inválido")
    val nif: String? = null,

    @field:Size(max = 12)
    val cc: String? = null,

    @field:Size(max = 11)
    @field:Pattern(regexp = "^$|^\\d{11}$", message = "NISS inválido")
    val niss: String? = null,

    @field:Size(max = 9)
    @field:Pattern(regexp = "^$|^\\d{9}$", message = "N.º Utente inválido")
    val utente: String? = null,

    @field:Size(max = 255)
    val address: String? = null,

    @field:Size(max = 10)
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

    @field:NotNull(message = "Informação sobre aluno do Colégio é obrigatória")
    val isColegioStudent: Boolean,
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

    @field:Size(max = 12)
    val cc: String? = null,

    @field:NotBlank(message = "Grau de parentesco é obrigatório")
    @field:Pattern(regexp = "^(PAI|MAE|TUTOR|OUTRO)$", message = "Grau de parentesco inválido")
    val relation: String,

    @field:NotNull(message = "Consentimento WhatsApp é obrigatório")
    val whatsAppConsent: Boolean,
)

data class EnrollmentSubmissionResponse(
    val submissionId: String,
    val enrollmentCount: Int,
    val athleteName: String,
    val status: String,
)
