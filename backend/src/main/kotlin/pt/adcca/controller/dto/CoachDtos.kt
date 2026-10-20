package pt.adcca.controller.dto

import jakarta.validation.constraints.Email
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Size
import java.math.BigDecimal
import java.time.LocalDate
import pt.adcca.error.Messages
import pt.adcca.model.CoachKind
import pt.adcca.model.UefaGrade

data class CreateCoachRequest(
    @field:Size(max = 255)
    override val name: String? = null,

    @field:Size(max = 100)
    override val givenName: String? = null,

    @field:Size(max = 100)
    override val familyName: String? = null,

    /** COACH (the default) may be invited to sign in; STAFF never can. Fixed at creation. */
    val kind: CoachKind? = null,

    override val birthDate: LocalDate? = null,
    override val sports: List<String>? = null,

    @field:Pattern(regexp = "^$|^9\\d{8}$", message = Messages.PHONE_INVALID)
    override val phone: String? = null,

    @field:Email(message = Messages.COACH_EMAIL_INVALID)
    @field:Size(max = 255)
    override val email: String? = null,

    @field:Pattern(regexp = "^$|^[1-9]\\d{8}$", message = Messages.NIF_INVALID)
    override val nif: String? = null,

    @field:Pattern(regexp = "^$|^\\d{8}\\s?[A-Z0-9]\\s?[A-Z0-9]{2}\\s?[A-Z0-9]$", message = Messages.CC_INVALID)
    override val cc: String? = null,

    override val ccValidity: LocalDate? = null,

    @field:Size(max = 30)
    override val tptdNumber: String? = null,

    override val tptdValidUntil: LocalDate? = null,

    override val uefaGrade: UefaGrade? = null,

    override val uefaValidUntil: LocalDate? = null,

    override val monthlyPayment: BigDecimal? = null,
) : CoachFieldsRequest

data class UpdateCoachRequest(
    @field:Size(max = 255)
    override val name: String? = null,

    @field:Size(max = 100)
    override val givenName: String? = null,

    @field:Size(max = 100)
    override val familyName: String? = null,

    override val birthDate: LocalDate? = null,
    override val sports: List<String>? = null,

    @field:Pattern(regexp = "^$|^9\\d{8}$", message = Messages.PHONE_INVALID)
    override val phone: String? = null,

    @field:Email(message = Messages.COACH_EMAIL_INVALID)
    @field:Size(max = 255)
    override val email: String? = null,

    @field:Pattern(regexp = "^$|^[1-9]\\d{8}$", message = Messages.NIF_INVALID)
    override val nif: String? = null,

    @field:Pattern(regexp = "^$|^\\d{8}\\s?[A-Z0-9]\\s?[A-Z0-9]{2}\\s?[A-Z0-9]$", message = Messages.CC_INVALID)
    override val cc: String? = null,

    override val ccValidity: LocalDate? = null,

    @field:Size(max = 30)
    override val tptdNumber: String? = null,

    override val tptdValidUntil: LocalDate? = null,

    override val uefaGrade: UefaGrade? = null,

    override val uefaValidUntil: LocalDate? = null,

    override val monthlyPayment: BigDecimal? = null,
) : CoachFieldsRequest

/** Where a coach is in getting access: from no login to a finished profile. */
enum class CoachAccountStatus { NO_ACCOUNT, INVITED, PROFILE_PENDING, ACTIVE, INACTIVE }

data class CoachResponse(
    val id: String,
    val name: String,
    val givenName: String? = null,
    val familyName: String? = null,
    val kind: CoachKind = CoachKind.COACH,
    val active: Boolean = true,
    val accountStatus: CoachAccountStatus = CoachAccountStatus.NO_ACCOUNT,
    val birthDate: String?,
    val sports: List<String>,
    val phone: String?,
    val email: String?,
    val nif: String?,
    val cc: String?,
    val ccValidity: String? = null,
    val tptdNumber: String? = null,
    val tptdValidUntil: String? = null,
    val uefaGrade: UefaGrade? = null,
    val uefaValidUntil: String? = null,
    val monthlyPayment: BigDecimal?,
    val hasAccount: Boolean = false,
    val documents: List<CoachDocumentResponse> = emptyList(),
    val photoUrl: String? = null,
)

data class CoachDocumentResponse(
    val id: String,
    val docType: String,
    val label: String,
    val fileName: String,
    val contentType: String,
    val downloadUrl: String?,
    val uploadedAt: String?,
)
