package pt.adcca.controller.dto

import pt.adcca.controller.dto.validation.PtNif
import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Size
import java.time.LocalDate
import pt.adcca.error.Messages

interface ParentFields {
    val name: String
    val email: String
    val phone: String?
    val nif: String?
    val cc: String?
    val ccValidity: LocalDate?
    val address: String?
    val postalCode: String?
    val city: String?
    val relation: String
    val whatsAppConsent: Boolean
}

data class ParentListResponse(
    val id: String,
    val name: String,
    val email: String,
    val phone: String?,
    val nif: String?,
    val cc: String?,
    val ccValidity: String?,
    val relation: String,
    val whatsAppConsent: Boolean,
    val athleteCount: Int,
    val athleteNames: List<String>,
    val totalMonthlyFee: Double?,
    val deletedAt: String? = null,
    // The rest of the record, for the export.
    val address: String? = null,
    val postalCode: String? = null,
    val city: String? = null,
    /** Whether the coach-child discount applies. */
    val isCoachChild: Boolean = false,
    /** Known only from a Férias or Colónias booking: no athlete or club enrolment. */
    val campOnly: Boolean = false,
)

data class ParentDetailResponse(
    val id: String,
    val name: String,
    val email: String,
    val phone: String?,
    val nif: String?,
    val cc: String?,
    val ccValidity: String?,
    val address: String?,
    val postalCode: String?,
    val city: String?,
    val relation: String,
    val whatsAppConsent: Boolean,
    /** Whether the coach-child discount applies: the parent is an active coach, or a child is linked to one. */
    val isCoachChild: Boolean,
    /** The parent's current (non-archived) athletes. */
    val athletes: List<ParentAthleteResponse>,
    /** Archived athletes, shown apart as history. */
    val archivedAthletes: List<ParentAthleteResponse> = emptyList(),
    /** Athletes this parent is a co-guardian of; another parent is their main guardian (and is billed). */
    val coGuardedAthletes: List<CoGuardedAthleteResponse> = emptyList(),
    val documents: List<ParentDocumentResponse>,
    val createdAt: String,
    val deletedAt: String? = null,
    /** Set once the parent was erased (terminal). */
    val anonymizedAt: String? = null,
)

data class ParentDocumentResponse(
    val id: String,
    val docType: String,
    val label: String,
    val fileName: String,
    val contentType: String,
    val downloadUrl: String?,
    val uploadedAt: String?,
)

data class ParentAthleteResponse(
    val id: String,
    val name: String,
    val birthDate: String,
    val gender: String,
    val schoolYear: String?,
    val activeSports: List<String>,
    val totalMonthlyFee: Double?,
    val hasAthleteOverride: Boolean = false,
    val enrollmentFees: List<ParentAthleteEnrollmentFeeResponse> = emptyList(),
    /** Signed link to the athlete's photo; null when there is none. */
    val photoUrl: String? = null,
    val ccValidity: String? = null,
    /** When the parent was last asked for a new CC, or null. */
    val ccRenewalRequestedAt: String? = null,
    /** EXPIRED or EXPIRING when the athlete is in the CC-expiry alert, else null. */
    val ccStatus: String? = null,
)

data class CoGuardedAthleteResponse(
    val id: String,
    val name: String,
    val activeSports: List<String>,
    val mainGuardianId: String,
    val mainGuardianName: String,
    /** Signed link to the athlete's photo; null when there is none. */
    val photoUrl: String? = null,
)

data class ParentAthleteEnrollmentFeeResponse(
    val enrollmentId: String,
    val sport: String,
    val level: String,
    val basePrice: Double,
    val discounts: List<DiscountLineResponse>,
    val monthlyFee: Double,
    val isOverridden: Boolean,
    val overrideNote: String?,
)

data class ParentSearchResponse(
    val id: String,
    val name: String,
    val email: String,
    val phone: String?,
    val relation: String,
    val athleteNames: List<String>,
    val athletes: List<ParentSearchAthleteResponse>,
    /** Known only from a Férias or Colónias booking: no athlete or club enrolment. */
    val campOnly: Boolean = false,
)

data class ParentSearchAthleteResponse(
    val id: String,
    val name: String,
    val birthDate: String,
    /** Signed link to the athlete's photo; null when there is none. */
    val photoUrl: String? = null,
)

data class CreateParentRequest(
    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    val name: String,

    @field:NotBlank(message = Messages.PARENT_EMAIL_REQUIRED)
    @field:Email(message = Messages.PARENT_EMAIL_INVALID)
    @field:Size(max = 255)
    val email: String,

    @field:Size(max = 9)
    @field:Pattern(regexp = "^$|^9\\d{8}$", message = Messages.PHONE_INVALID)
    val phone: String? = null,

    @field:Size(max = 9)
    @field:PtNif
    val nif: String? = null,

    @field:Size(max = 14)
    @field:Pattern(regexp = "^$|^\\d{8}\\s?[A-Z0-9]\\s?[A-Z0-9]{2}\\s?[A-Z0-9]$", message = Messages.CC_INVALID)
    val cc: String? = null,

    val ccValidity: LocalDate? = null,

    @field:Size(max = 255)
    val address: String? = null,

    @field:Size(max = 20)
    val postalCode: String? = null,

    @field:Size(max = 120)
    val city: String? = null,

    @field:NotBlank(message = Messages.PARENT_RELATION_REQUIRED)
    @field:Pattern(
        regexp = "^(PAI|MAE|TUTOR|OUTRO)$",
        message = Messages.PARENT_RELATION_INVALID,
    )
    val relation: String,

    val whatsAppConsent: Boolean = false,
)

data class UpdateParentRequest(
    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    override val name: String,

    @field:NotBlank(message = Messages.PARENT_EMAIL_REQUIRED)
    @field:Email(message = Messages.PARENT_EMAIL_INVALID)
    @field:Size(max = 255)
    override val email: String,

    @field:Size(max = 9)
    @field:Pattern(regexp = "^$|^9\\d{8}$", message = Messages.PHONE_INVALID)
    override val phone: String? = null,

    @field:Size(max = 9)
    @field:PtNif
    override val nif: String? = null,

    @field:Size(max = 14)
    @field:Pattern(regexp = "^$|^\\d{8}\\s?[A-Z0-9]\\s?[A-Z0-9]{2}\\s?[A-Z0-9]$", message = Messages.CC_INVALID)
    override val cc: String? = null,

    override val ccValidity: LocalDate? = null,

    @field:Size(max = 255)
    override val address: String? = null,

    @field:Size(max = 20)
    override val postalCode: String? = null,

    @field:Size(max = 120)
    override val city: String? = null,

    @field:NotBlank(message = Messages.PARENT_RELATION_REQUIRED)
    @field:Pattern(
        regexp = "^(PAI|MAE|TUTOR|OUTRO)$",
        message = Messages.PARENT_RELATION_INVALID,
    )
    override val relation: String,

    override val whatsAppConsent: Boolean = false,
) : ParentFields
