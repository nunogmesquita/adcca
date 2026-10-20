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
import java.util.UUID
import pt.adcca.error.Messages

data class CreateEnrollmentRequest(

    @field:Valid
    @field:NotNull(message = Messages.ENROLLMENT_ATHLETE_DATA_REQUIRED)
    var athlete: AthleteRequest,

    @field:Valid
    @field:NotNull(message = Messages.PARENT_DATA_REQUIRED)
    var parent: ParentRequest,

    @field:NotEmpty(message = Messages.ENROLLMENT_SELECTIONS_REQUIRED)
    @field:Valid
    override val selections: List<ActivitySelectionRequest>,

    @field:NotNull(message = Messages.ENROLLMENT_SIBLING_INFO_REQUIRED)
    override var hasSibling: Boolean,

    @field:NotNull(message = Messages.ENROLLMENT_COACH_CHILD_INFO_REQUIRED)
    override var isCoachChild: Boolean,

    @field:NotNull(message = Messages.ENROLLMENT_CONSENT_CANCEL_REQUIRED)
    override var consentCancel: Boolean,

    @field:NotNull(message = Messages.ENROLLMENT_CONSENT_DATA_REQUIRED)
    override var consentData: Boolean,

    override val consentImage: Boolean? = null,

    override val consentPhysical: Boolean? = null,

    @field:Size(max = 2000)
    override val observations: String? = null,
) : EnrollmentSubmissionFieldsRequest

data class AthleteRequest(

    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    override val name: String,

    @field:NotNull(message = Messages.BIRTH_DATE_REQUIRED)
    @field:Past(message = Messages.ATHLETE_BIRTH_DATE_PAST)
    override var birthDate: LocalDate,

    @field:NotBlank(message = Messages.GENDER_REQUIRED)
    @field:Pattern(regexp = "^[MF]$", message = Messages.ATHLETE_GENDER_INVALID)
    override val gender: String,

    @field:NotBlank(message = Messages.ATHLETE_SCHOOL_YEAR_REQUIRED)
    @field:Size(max = 50)
    override val schoolYear: String,

    @field:Size(max = 9)
    @field:Pattern(regexp = "^$|^[1-9]\\d{8}$", message = Messages.NIF_INVALID)
    override val nif: String? = null,

    @field:Size(max = 14)
    @field:Pattern(regexp = "^$|^\\d{8}\\s?[A-Z0-9]\\s?[A-Z0-9]{2}\\s?[A-Z0-9]$", message = Messages.CC_INVALID)
    override val cc: String? = null,

    override val ccValidity: LocalDate? = null,

    @field:Size(max = 11)
    @field:Pattern(regexp = "^$|^\\d{11}$", message = Messages.ATHLETE_NISS_INVALID)
    override val niss: String? = null,

    @field:Size(max = 9)
    @field:Pattern(regexp = "^$|^\\d{9}$", message = Messages.ATHLETE_HEALTH_NUMBER_INVALID)
    override val healthNumber: String? = null,

    @field:Size(max = 255)
    override val address: String? = null,

    @field:Size(max = 10)
    @field:Pattern(regexp = "^$|^\\d{4}-\\d{3}$", message = Messages.ATHLETE_ZIP_CODE_INVALID)
    override val zipCode: String? = null,

    @field:Size(max = 100)
    override val city: String? = null,

    @field:Size(max = 9)
    @field:Pattern(regexp = "^$|^9\\d{8}$", message = Messages.PHONE_INVALID)
    override val phone: String? = null,

    @field:Positive(message = Messages.ATHLETE_HEIGHT_POSITIVE)
    override val height: Int? = null,

    @field:Positive(message = Messages.ATHLETE_WEIGHT_POSITIVE)
    override val weight: Int? = null,

    @field:NotNull(message = Messages.ENROLLMENT_CALDINHAS_INFO_REQUIRED)
    override var isCaldinhasStudent: Boolean,
) : AthleteFieldsRequest

data class ParentRequest(

    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    val name: String,

    @field:NotBlank(message = Messages.PARENT_EMAIL_REQUIRED)
    @field:Email(message = Messages.PARENT_EMAIL_INVALID)
    @field:Size(max = 255)
    val email: String,

    @field:NotBlank(message = Messages.ENROLLMENT_CONTACT_REQUIRED)
    @field:Pattern(regexp = "^9\\d{8}$", message = Messages.PHONE_INVALID)
    val phone: String,

    @field:Size(max = 9)
    @field:Pattern(regexp = "^$|^[1-9]\\d{8}$", message = Messages.NIF_INVALID)
    val nif: String? = null,

    @field:Size(max = 14)
    @field:Pattern(regexp = "^$|^\\d{8}\\s?[A-Z0-9]\\s?[A-Z0-9]{2}\\s?[A-Z0-9]$", message = Messages.CC_INVALID)
    val cc: String? = null,

    val ccValidity: LocalDate? = null,

    @field:NotBlank(message = Messages.PARENT_RELATION_REQUIRED)
    @field:Pattern(regexp = "^(PAI|MAE|TUTOR|OUTRO)$", message = Messages.PARENT_RELATION_INVALID)
    val relation: String,

    @field:NotNull(message = Messages.ENROLLMENT_CONSENT_WHATSAPP_REQUIRED)
    var whatsAppConsent: Boolean,
)

data class ActivitySelectionRequest(
    @field:NotBlank(message = Messages.SPORT_REQUIRED)
    val sport: String,

    @field:NotBlank(message = Messages.LEVEL_REQUIRED)
    val level: String,
)

data class EnrollmentSubmissionResponse(
    val submissionId: String,
    val athleteId: String,
    val parentId: String,
    val enrollmentCount: Int,
    val athleteName: String,
    val whatsappLinks: List<WhatsAppGroupLinkDto> = emptyList(),
    /** Grant for the follow-up document uploads (sent as X-Upload-Grant); null when none apply. */
    val uploadToken: String? = null,
)

data class WhatsAppGroupLinkDto(
    val sport: String,
    val level: String,
    val link: String,
)

/**
 * An athlete's current enrollment in the active season: sport/level plus its status. For
 * WAITLISTED entries, [waitlistRank] is the 1-based FIFO position (by createdAt) in that
 * activity's waiting list; null for ACTIVE entries.
 */
data class ActiveSportResponse(
    val sport: String,
    val level: String,
    val status: String,
    val waitlistRank: Int? = null,
)

data class AddActivityRequest(
    @field:NotNull(message = Messages.ENROLLMENT_ATHLETE_DATA_REQUIRED)
    val athleteId: UUID,

    // Activities to add. May be empty when the request only removes activities.
    @field:Valid
    val selections: List<ActivitySelectionRequest> = emptyList(),

    // Activities to remove (cancel). May be empty when the request only adds activities.
    @field:Valid
    val removals: List<ActivitySelectionRequest> = emptyList(),
)

data class RenewEnrollmentRequest(

    @field:NotNull(message = Messages.ENROLLMENT_ATHLETE_DATA_REQUIRED)
    val athleteId: UUID,

    @field:Valid
    @field:NotNull(message = Messages.ENROLLMENT_ATHLETE_DATA_REQUIRED)
    var athlete: AthleteRequest,

    @field:Valid
    @field:NotNull(message = Messages.PARENT_DATA_REQUIRED)
    var parent: ParentRequest,

    @field:NotEmpty(message = Messages.ENROLLMENT_SELECTIONS_REQUIRED)
    @field:Valid
    override val selections: List<ActivitySelectionRequest>,

    @field:NotNull(message = Messages.ENROLLMENT_SIBLING_INFO_REQUIRED)
    override var hasSibling: Boolean,

    @field:NotNull(message = Messages.ENROLLMENT_COACH_CHILD_INFO_REQUIRED)
    override var isCoachChild: Boolean,

    @field:NotNull(message = Messages.ENROLLMENT_CONSENT_CANCEL_REQUIRED)
    override var consentCancel: Boolean,

    @field:NotNull(message = Messages.ENROLLMENT_CONSENT_DATA_REQUIRED)
    override var consentData: Boolean,

    override val consentImage: Boolean? = null,

    override val consentPhysical: Boolean? = null,

    @field:Size(max = 2000)
    override val observations: String? = null,
) : EnrollmentSubmissionFieldsRequest
