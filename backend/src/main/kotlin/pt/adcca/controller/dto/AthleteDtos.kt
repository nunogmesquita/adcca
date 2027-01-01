package pt.adcca.controller.dto

import com.fasterxml.jackson.annotation.JsonProperty
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Past
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Positive
import jakarta.validation.constraints.Size
import java.math.BigDecimal
import java.time.LocalDate
import pt.adcca.controller.dto.validation.PtNif
import pt.adcca.error.Messages
import pt.adcca.model.enums.IdDocumentType

// --- Athlete List Response (one row per athlete, deduplicated) ---

data class AthleteListResponse(
    val id: String,
    val name: String,
    val birthDate: String,
    val gender: String,
    val schoolYear: String?,
    val phone: String?,
    @get:JsonProperty("isCaldinhasStudent")
    val isCaldinhasStudent: Boolean,
    @get:JsonProperty("isEducatorChild")
    val isEducatorChild: Boolean = false,
    val parentName: String,
    val parentEmail: String,
    val enrollmentCount: Int,
    val activeSports: List<String>,
    val siblingCount: Int,
    val futsalLevel: String?,
    val totalMonthlyFee: BigDecimal?,
    val status: String,
    val deletedAt: String? = null,
    /** EXPIRED or EXPIRING when the athlete is in the CC-expiry alert, else null. */
    val ccStatus: String? = null,
    /** Signed link to the athlete's photo, for the photo view of the list. */
    val photoUrl: String? = null,
    // The rest of the record, for the export.
    val nif: String? = null,
    val cc: String? = null,
    val idDocumentType: IdDocumentType = IdDocumentType.CITIZEN_CARD,
    val ccValidity: String? = null,
    val address: String? = null,
    val zipCode: String? = null,
    val city: String? = null,
    val height: Int? = null,
    val weight: Int? = null,
    val parentPhone: String? = null,
    val parentNif: String? = null,
    val siblingNames: List<String> = emptyList(),
    /** The kinds of documents on file (PHOTO, CITIZEN_CARD, ...). */
    val documentTypes: List<String> = emptyList(),
)

// --- Athlete Detail Response (full info + parent + enrollment history) ---

data class AthleteDetailResponse(
    val id: String,
    val name: String,
    val birthDate: String,
    val gender: String,
    val schoolYear: String?,
    val phone: String?,
    val nif: String?,
    val cc: String?,
    val idDocumentType: IdDocumentType = IdDocumentType.CITIZEN_CARD,
    val ccValidity: String?,
    /** When the parent was last asked for a new CC, or null. */
    val ccRenewalRequestedAt: String? = null,
    /** EXPIRED or EXPIRING when the athlete is in the CC-expiry alert, else null. */
    val ccStatus: String? = null,
    val address: String?,
    val zipCode: String?,
    val city: String?,
    val height: Int?,
    val weight: Int?,
    @get:JsonProperty("isCaldinhasStudent")
    val isCaldinhasStudent: Boolean,
    @get:JsonProperty("isEducatorChild")
    val isEducatorChild: Boolean = false,
    val parent: AthleteParentResponse,
    val siblings: List<AthleteSiblingResponse>,
    val enrollmentHistory: List<AthleteEnrollmentHistoryEntry>,
    val documents: List<AthleteDocumentResponse>,
    val photoUrl: String?,
    val createdAt: String,
    /** Set while the athlete is archived, with why. */
    val deletedAt: String? = null,
    val archivedReason: String? = null,
    /** Set once the athlete was erased (terminal). */
    val anonymizedAt: String? = null,
    /** The guardian's image answer on the latest enrollment; null when never answered. */
    val imageConsent: Boolean? = null,
    /** What the club writes for itself; only admins get it. */
    val notes: String? = null,
)

data class AthleteSiblingResponse(
    val id: String,
    val name: String,
    val birthDate: String,
    val gender: String,
    val schoolYear: String?,
    /** Signed link to the sibling's photo; null when there is none. */
    val photoUrl: String? = null,
)

data class AthleteParentResponse(
    val id: String,
    val name: String,
    val email: String,
    val phone: String?,
    val nif: String?,
    val cc: String?,
    val idDocumentType: IdDocumentType = IdDocumentType.CITIZEN_CARD,
    val ccValidity: String?,
    val relation: String,
    val whatsAppConsent: Boolean,
)

/** A team the athlete is on, with their shirt number and position in it. */
data class AthleteTeamResponse(
    val teamId: String,
    val teamName: String,
    val activityId: String,
    val sport: String,
    val level: String,
    val season: String,
    val jerseyNumber: Int?,
    val position: String?,
    /** The team's recorded trainings the athlete was on the sheet of, and how many of them they came to. */
    val sessions: Int,
    val attended: Int,
)

data class AthleteEnrollmentHistoryEntry(
    val submissionId: String,
    val season: String,
    val selections: List<AthleteEnrollmentSelection>,
    @get:JsonProperty("isCoachChild")
    val isCoachChild: Boolean,
    val createdAt: String,
    /** What the parent wrote with it; null for coaches. */
    val observations: String? = null,
    /** Made by the club, so Inscrições has no page of it. */
    val byClub: Boolean = false,
)

data class AthleteEnrollmentSelection(
    val enrollmentId: String,
    val activityId: String,
    val sport: String,
    val level: String,
    val status: String,
)

data class AthleteDocumentResponse(
    val id: String,
    val docType: String,
    val label: String,
    val fileName: String,
    val contentType: String,
    val downloadUrl: String?,
    val uploadedAt: String?,
)

// --- Update Athlete Request ---

data class UpdateAthleteNotesRequest(
    @field:Size(max = 5000)
    val notes: String?,
)

data class UpdateAthleteRequest(
    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    override val name: String,

    @field:NotNull(message = Messages.BIRTH_DATE_REQUIRED)
    @field:Past(message = Messages.ATHLETE_BIRTH_DATE_PAST)
    override var birthDate: LocalDate,

    @field:NotBlank(message = Messages.GENDER_REQUIRED)
    @field:Pattern(regexp = "^[MF]$", message = Messages.ATHLETE_GENDER_INVALID)
    override val gender: String,

    @field:Size(max = 50)
    override val schoolYear: String? = null,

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

    @JsonProperty("isCaldinhasStudent")
    override val isCaldinhasStudent: Boolean = false,

    /** Son or daughter of an educator of the Colégio; the admin form always asks it. */
    @JsonProperty("isEducatorChild")
    override val isEducatorChild: Boolean? = null,

    val parentId: java.util.UUID? = null,

    @field:jakarta.validation.Valid
    var parent: UpdateAthleteParentRequest? = null,

    val siblingIds: List<java.util.UUID>? = null,

    /** On creation only: the coach this athlete is a son or daughter of. */
    val coachId: java.util.UUID? = null,

    /** On an edit by an admin: the image consent, kept on the latest enrolment. Null leaves it. */
    val imageConsent: Boolean? = null,
) : AthleteFieldsRequest

data class UpdateAthleteParentRequest(
    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    override val name: String,

    @field:NotBlank(message = Messages.PARENT_EMAIL_REQUIRED)
    @field:jakarta.validation.constraints.Email(message = Messages.PARENT_EMAIL_INVALID)
    @field:Size(max = 255)
    override val email: String,

    @field:Size(max = 9)
    @field:Pattern(regexp = "^$|^9\\d{8}$", message = Messages.PHONE_INVALID)
    override val phone: String? = null,

    @field:Size(max = 9)
    override val nif: String? = null,

    @field:Size(max = 14)
    override val cc: String? = null,
    override val idDocumentType: IdDocumentType? = null,

    override val ccValidity: LocalDate? = null,

    @field:NotBlank(message = Messages.PARENT_RELATION_REQUIRED)
    @field:Pattern(
        regexp = "^(PAI|MAE|TUTOR|OUTRO)$",
        message = Messages.PARENT_RELATION_INVALID,
    )
    override val relation: String,

    override val whatsAppConsent: Boolean = false,
) : ParentFields
