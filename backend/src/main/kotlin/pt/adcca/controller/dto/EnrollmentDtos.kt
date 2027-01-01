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
import pt.adcca.controller.dto.validation.PtNif
import pt.adcca.error.Messages
import pt.adcca.model.enums.IdDocumentType

/** Far more activities than the club has for one athlete; it only keeps a request from growing without end. */
private const val MAX_SELECTIONS = 50

data class CreateEnrollmentRequest(

    @field:Valid
    @field:NotNull(message = Messages.ENROLLMENT_ATHLETE_DATA_REQUIRED)
    var athlete: AthleteRequest,

    @field:Valid
    @field:NotNull(message = Messages.PARENT_DATA_REQUIRED)
    var parent: ParentRequest,

    @field:NotEmpty(message = Messages.ENROLLMENT_SELECTIONS_REQUIRED)
    @field:Size(max = MAX_SELECTIONS)
    override val selections: List<@Valid ActivitySelectionRequest>,

    override var hasSibling: Boolean? = null,

    @field:NotNull(message = Messages.ENROLLMENT_COACH_CHILD_INFO_REQUIRED)
    override var isCoachChild: Boolean,

    @field:NotNull(message = Messages.ENROLLMENT_CONSENT_CANCEL_REQUIRED)
    override var consentCancel: Boolean,

    @field:NotNull(message = Messages.ENROLLMENT_CONSENT_DATA_REQUIRED)
    override var consentData: Boolean,

    override val consentImage: Boolean? = null,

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
    @field:PtNif
    override val nif: String? = null,

    @field:Size(max = 14)
    override val cc: String? = null,
    override val idDocumentType: IdDocumentType? = null,

    override val ccValidity: LocalDate? = null,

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

    /** Son or daughter of an educator of the Colégio: the form asks it with no answer chosen. */
    @com.fasterxml.jackson.annotation.JsonProperty("isEducatorChild")
    override var isEducatorChild: Boolean? = null,
) : AthleteFieldsRequest

data class ParentRequest(

    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    override val name: String,

    @field:NotBlank(message = Messages.PARENT_EMAIL_REQUIRED)
    @field:Email(message = Messages.PARENT_EMAIL_INVALID)
    @field:Size(max = 255)
    override val email: String,

    @field:NotBlank(message = Messages.ENROLLMENT_CONTACT_REQUIRED)
    @field:Pattern(regexp = "^9\\d{8}$", message = Messages.PHONE_INVALID)
    override val phone: String,

    @field:Size(max = 9)
    @field:PtNif
    override val nif: String? = null,

    @field:Size(max = 14)
    override val cc: String? = null,
    override val idDocumentType: IdDocumentType? = null,

    override val ccValidity: LocalDate? = null,

    @field:NotBlank(message = Messages.PARENT_RELATION_REQUIRED)
    @field:Pattern(regexp = "^(PAI|MAE|TUTOR|OUTRO)$", message = Messages.PARENT_RELATION_INVALID)
    override val relation: String,

    @field:NotNull(message = Messages.ENROLLMENT_CONSENT_WHATSAPP_REQUIRED)
    override var whatsAppConsent: Boolean,
) : ParentFields

data class ActivitySelectionRequest(
    @field:NotBlank(message = Messages.SPORT_REQUIRED)
    @field:Size(max = 50)
    val sport: String,

    @field:NotBlank(message = Messages.LEVEL_REQUIRED)
    @field:Size(max = 255)
    val level: String,
)

data class EnrollmentSubmissionResponse(
    val submissionId: String,
    val athleteId: String,
    val parentId: String,
    val enrollmentCount: Int,
    val athleteName: String,
    val whatsappLinks: List<WhatsAppGroupLinkDto> = emptyList(),
    val calendarLinks: List<CalendarLinkDto> = emptyList(),
    /** What became of each chosen activity: confirmed, or on the waiting list at a position. */
    val enrollments: List<EnrollmentOutcomeDto> = emptyList(),
    /** Grant for the follow-up document uploads (sent as X-Upload-Grant); null when none apply. */
    val uploadToken: String? = null,
)

data class EnrollmentOutcomeDto(
    val sport: String,
    val level: String,
    /** ACTIVE or WAITLISTED. */
    val status: String,
    /** 1-based place on the waiting list; null when confirmed. */
    val waitlistPosition: Int?,
)

data class WhatsAppGroupLinkDto(
    val sport: String,
    val level: String,
    val link: String,
)

data class CalendarLinkDto(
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
    @field:Size(max = MAX_SELECTIONS)
    val selections: List<@Valid ActivitySelectionRequest> = emptyList(),

    // Activities to remove (cancel). May be empty when the request only adds activities.
    @field:Size(max = MAX_SELECTIONS)
    val removals: List<@Valid ActivitySelectionRequest> = emptyList(),

    /**
     * When an added activity is full, the removals are kept until it has a place, unless the parent
     * chose to cancel them anyway.
     */
    val cancelRemovalsIfWaitlisted: Boolean = false,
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
    @field:Size(max = MAX_SELECTIONS)
    override val selections: List<@Valid ActivitySelectionRequest>,

    override var hasSibling: Boolean? = null,

    @field:NotNull(message = Messages.ENROLLMENT_COACH_CHILD_INFO_REQUIRED)
    override var isCoachChild: Boolean,

    @field:NotNull(message = Messages.ENROLLMENT_CONSENT_CANCEL_REQUIRED)
    override var consentCancel: Boolean,

    @field:NotNull(message = Messages.ENROLLMENT_CONSENT_DATA_REQUIRED)
    override var consentData: Boolean,

    override val consentImage: Boolean? = null,

    @field:Size(max = 2000)
    override val observations: String? = null,
) : EnrollmentSubmissionFieldsRequest

data class ChangePreviewRequest(
    @field:Size(max = MAX_SELECTIONS)
    val selections: List<@Valid ActivitySelectionRequest> = emptyList(),

    @field:Size(max = MAX_SELECTIONS)
    val removals: List<@Valid ActivitySelectionRequest> = emptyList(),
)

/** A discount by name, e.g. "Desconto Filho de Treinador" at 100%. */
data class AppliedDiscount(val label: String, val percentage: java.math.BigDecimal)

/** What a change of activities costs, with the discounts and fixed fees the invoices apply. */
data class ChangePreviewResponse(
    val monthlyBefore: java.math.BigDecimal,
    val monthlyAfter: java.math.BigDecimal,
    /** Share of the join month the new activities pay: 100, 50 or 0. */
    val joinMonthPercentage: Int,
    val joinStartDate: java.time.LocalDate,
    val enrollmentFeeIncrease: java.math.BigDecimal,
    val insuranceIncrease: java.math.BigDecimal = java.math.BigDecimal.ZERO,
    /** Discounts of 100% or more: no insurance or enrolment fee this season. */
    val initialFeesWaived: Boolean = false,
    /** The discounts on the monthly fee after the change. */
    val discounts: List<AppliedDiscount> = emptyList(),
    /** Activities that are full: the child would wait for a place. */
    val waitlisted: List<String>,
)
