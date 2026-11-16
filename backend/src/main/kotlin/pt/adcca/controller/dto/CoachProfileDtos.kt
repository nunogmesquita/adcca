package pt.adcca.controller.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Positive
import jakarta.validation.constraints.Size
import java.time.LocalDate
import pt.adcca.error.Messages
import pt.adcca.model.TptdGrade
import pt.adcca.model.UefaGrade
import pt.adcca.model.enums.Gender

/**
 * A coach's own profile. It leaves out what only the admin sees or sets: monthly pay, account
 * state and kind.
 */
data class CoachProfileResponse(
    val id: String,
    val fullName: String,
    /** The login. The coach cannot change it; an admin can. */
    val email: String?,
    val birthDate: String?,
    val gender: Gender?,
    val phone: String?,
    val nif: String?,
    val cc: String?,
    val ccValidity: String?,
    val iban: String?,
    val address: String?,
    val postalCode: String?,
    val city: String?,
    val profession: String?,
    val sports: List<String>,
    /** The sports of the teams they coach this season, which decide what the menu offers. */
    val teamSports: List<String> = emptyList(),
    /** Every sport the club has, for the coach to pick from. */
    val availableSports: List<String>,
    val tptdNumber: String?,
    val tptdGrade: TptdGrade?,
    val tptdValidity: String?,
    val uefaGrade: UefaGrade?,
    /** Set by the admin; the coach only sees it. */
    val securityManager: Boolean,
    val photoUrl: String?,
    val documents: List<CoachDocumentResponse>,
    val profileComplete: Boolean,
    /** What is still needed before the profile can be marked complete. */
    val missingFields: List<String>,
)

data class UpdateCoachProfileRequest(
    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    val fullName: String,

    val birthDate: LocalDate? = null,

    /** Left out, it stays as it is. */
    val gender: Gender? = null,

    @field:Pattern(regexp = "^$|^9\\d{8}$", message = Messages.PHONE_INVALID)
    val phone: String? = null,

    @field:Pattern(regexp = "^$|^[1-9]\\d{8}$", message = Messages.NIF_INVALID)
    val nif: String? = null,

    @field:Pattern(regexp = "^$|^\\d{8}\\s?[A-Z0-9]\\s?[A-Z0-9]{2}\\s?[A-Z0-9]$", message = Messages.CC_INVALID)
    val cc: String? = null,

    val ccValidity: LocalDate? = null,

    @field:Size(max = 40)
    val iban: String? = null,

    @field:Size(max = 255)
    val address: String? = null,

    @field:Size(max = 8)
    @field:Pattern(regexp = "^$|^\\d{4}-\\d{3}$", message = Messages.ATHLETE_ZIP_CODE_INVALID)
    val postalCode: String? = null,

    @field:Size(max = 100)
    val city: String? = null,

    @field:Size(max = 100)
    val profession: String? = null,

    val sports: List<String>? = null,

    @field:Size(max = 30)
    val tptdNumber: String? = null,

    val tptdGrade: TptdGrade? = null,

    val tptdValidity: LocalDate? = null,

    val uefaGrade: UefaGrade? = null,

    /** True when the coach finishes the welcome steps; rejected while required data is missing. */
    val complete: Boolean? = null,
)

data class RequestCoachUploadRequest(
    @field:NotBlank(message = Messages.DOCUMENT_TYPE_REQUIRED)
    @field:Pattern(
        regexp = "^(PHOTO|CITIZEN_CARD|TPTD_CERTIFICATE|UEFA_LICENSE|CRIMINAL_RECORD|LINK_DECLARATION|" +
            "SBV_DIPLOMA|SECURITY_COURSE|PHYSIO_LICENCE)$",
        message = Messages.DOCUMENT_TYPE_INVALID,
    )
    val docType: String,

    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    val fileName: String,

    @field:NotBlank(message = Messages.DOCUMENT_CONTENT_TYPE_REQUIRED)
    @field:Pattern(
        regexp = "^(image/jpeg|image/png|image/webp|application/pdf)$",
        message = Messages.DOCUMENT_CONTENT_TYPE_INVALID,
    )
    val contentType: String,

    @field:NotNull(message = Messages.DOCUMENT_FILE_SIZE_REQUIRED)
    @field:Positive(message = Messages.DOCUMENT_FILE_SIZE_POSITIVE)
    val fileSize: Long,
)
