package pt.adcca.controller.dto

import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Past
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Size
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import pt.adcca.error.Messages
import pt.adcca.model.enums.EmdStatus
import pt.adcca.model.enums.HomeAway
import pt.adcca.model.enums.IdDocumentType
import pt.adcca.model.enums.TeamEventType

// What the parent portal shows a family about itself. Nothing internal to the club travels here:
// no fee overrides, admin observations, coach notes, wellness or effort scores.

data class PortalSessionResponse(val token: String, val expiresInMinutes: Long)

data class PortalMeResponse(
    val id: UUID,
    /** Sent back with an edit, so a change the club made meanwhile is not overwritten. */
    val version: Long,
    val name: String,
    val email: String,
    val phone: String?,
    val nif: String?,
    val cc: String?,
    val idDocumentType: IdDocumentType = IdDocumentType.CITIZEN_CARD,
    val ccValidity: LocalDate?,
    val relation: String,
    val whatsAppConsent: Boolean,
    val archived: Boolean,
    /** The season enrolments go to now, or null when the club has none active. */
    val activeSeason: String?,
    /** A request to change the sign-in email still waiting for the club. */
    val pendingEmailChange: String?,
    /** The guardian's own Cartão de Cidadão file, when the club has one. */
    val ccDocument: PortalDocument? = null,
    val children: List<PortalChildSummary>,
    val alerts: List<PortalAlert>,
)

data class PortalChildSummary(
    val id: UUID,
    val name: String,
    val birthDate: LocalDate,
    val archived: Boolean,
    /** Activities in the active season, waitlisted ones included. */
    val activities: List<PortalActivityLabel>,
    /** True when the child has nothing in the active season, so the portal offers renewal. */
    val renewable: Boolean,
    val photoUrl: String? = null,
    /** MAIN for the guardian who is billed and enrols; CO for a co-guardian, who only follows the child. */
    val role: PortalGuardianRole = PortalGuardianRole.MAIN,
    /** The required consents were never answered (an enrolment made by the club): ask them now. */
    val consentsPending: Boolean = false,
)

enum class PortalGuardianRole { MAIN, CO }

data class PortalActivityLabel(val name: String, val waitlisted: Boolean)

enum class PortalAlertKind { CC_EXPIRING, CC_EXPIRED, EMD_MISSING, EMD_UNSIGNED }

data class PortalAlert(
    val kind: PortalAlertKind,
    val athleteId: UUID,
    val athleteName: String,
    val date: LocalDate?,
)

data class PortalAthleteResponse(
    val id: UUID,
    val version: Long,
    val name: String,
    val birthDate: LocalDate,
    val photoUrl: String? = null,
    val gender: String,
    val schoolYear: String?,
    val nif: String?,
    val cc: String?,
    val idDocumentType: IdDocumentType = IdDocumentType.CITIZEN_CARD,
    val ccValidity: LocalDate?,
    val address: String?,
    val zipCode: String?,
    val city: String?,
    val phone: String?,
    val archived: Boolean,
    /** What the child's active enrollments cost a month, with discounts and any override; null without any. */
    val monthlyTotal: BigDecimal? = null,
    val enrollments: List<PortalEnrollment>,
    val teams: List<PortalTeam>,
    val emd: PortalEmd,
    val consents: PortalConsents,
    val measurements: PortalMeasurements,
    val documents: List<PortalDocument>,
    val role: PortalGuardianRole = PortalGuardianRole.MAIN,
    /** For the main guardian: the names of the co-guardians who also follow the child. Empty for a co-guardian. */
    val coGuardians: List<String> = emptyList(),
    /** The child's brothers and sisters this guardian also follows; never another family's children. */
    val siblings: List<PortalSibling> = emptyList(),
)

data class PortalSibling(
    val id: UUID,
    val name: String,
    val photoUrl: String? = null,
)

data class PortalEnrollment(
    val id: UUID,
    /** The submission it came from; its original copy is at /parent/submissions/{id}. */
    val submissionId: UUID,
    val hasOriginal: Boolean,
    val season: String,
    val activity: String,
    val status: String,
    /** The billed monthly fee for an active enrollment (discounts, overrides); the list price otherwise. */
    val monthlyFee: BigDecimal,
    val schedule: List<ScheduleSlotPublicResponse>,
    /** The activity trains in teams and the club has not put the child in one yet: no timetable to show. */
    val teamPending: Boolean = false,
    val location: String,
    val startDate: LocalDate,
    val cancelledAt: Instant?,
    val submittedAt: Instant?,
)

data class PortalTeam(val name: String, val activity: String, val jerseyNumber: Int?)

/** [applies] is false for a child in no sport that asks for the exam; the portal then leaves it out. */
data class PortalEmd(val status: EmdStatus, val applies: Boolean = true)

data class PortalConsents(
    val image: Boolean,
    val givenAt: Instant?,
    /** The required consents were never answered and must be accepted. */
    val pending: Boolean = false,
)

data class PortalMeasurements(val height: PortalMeasurement?, val weight: PortalMeasurement?)

data class PortalMeasurement(val value: BigDecimal, val measuredOn: LocalDate)

/** [downloadUrl] is a short-lived link to the file, so the parent can see what was handed in. */
data class PortalDocument(
    val id: UUID,
    val docType: String,
    val uploadedAt: Instant?,
    val downloadUrl: String? = null,
    /** Shown on the row and used to preview a photo, the same as on the admin's record. */
    val fileName: String? = null,
    val contentType: String? = null,
)

data class PortalAttendanceResponse(
    val months: List<PortalAttendanceMonth>,
    val sessions: List<PortalAttendanceSession>,
)

data class PortalAttendanceMonth(
    val month: String,
    val present: Int,
    val late: Int,
    val excused: Int,
    val absent: Int,
)

/** EXCUSED here also covers an injured athlete, so the parent sees no injury detail. */
enum class PortalAttendanceStatus { PRESENT, LATE, EXCUSED, ABSENT }

data class PortalAttendanceSession(val date: LocalDate, val team: String, val status: PortalAttendanceStatus)

data class PortalInvoiceSummary(
    val id: UUID,
    val referenceMonth: String,
    val season: String,
    val offCycle: Boolean,
    val netAmount: BigDecimal,
    val status: String,
    val dueDate: LocalDate?,
    val paidAt: Instant?,
    val hasReceipt: Boolean,
    /** A co-guardian's view of the main guardian's invoice: only their child's lines, no documents. */
    val sharedView: Boolean = false,
    /** Shared view billing more than the lines shown: the whole amount, which the reference pays. */
    val invoiceTotal: BigDecimal? = null,
    /** The Férias edition a Férias invoice is for, shown in place of the month; null otherwise. */
    val feriasEdition: String? = null,
)

data class PortalInvoiceDetail(
    val summary: PortalInvoiceSummary,
    val grossAmount: BigDecimal,
    val creditApplied: BigDecimal,
    val lineItems: List<PortalInvoiceLine>,
    /** Payable instruments; only for invoices waiting for payment. */
    val multibanco: PortalMultibanco?,
    val mbway: PortalMbway?,
    /** Opens our payment page, which then takes the place of both instruments. */
    val paymentToken: String?,
    val hasPaymentNote: Boolean,
)

data class PortalInvoiceLine(val description: String, val amount: BigDecimal, val type: String)

data class PortalMultibanco(
    val entity: String?,
    val reference: String?,
    val amount: BigDecimal,
    val expiresAt: Instant?,
)

data class PortalMbway(val payLinkUrl: String, val expiresAt: Instant?)

data class PortalCreditsResponse(val available: BigDecimal, val credits: List<PortalCredit>)

data class PortalCredit(val amount: BigDecimal, val remaining: BigDecimal, val reason: String, val createdAt: Instant?)

data class PortalEquipmentOrder(
    val id: UUID,
    val athleteId: UUID?,
    val athleteName: String?,
    val createdAt: Instant?,
    val status: String,
    val paymentStatus: String,
    val lines: List<PortalOrderLine>,
    val total: BigDecimal,
)

/** [delivered] once handed over (a kit: all its articles); [deliveredOn] the day it was, when known. */
data class PortalOrderLine(
    val name: String,
    val size: String?,
    val quantity: Int,
    val delivered: Boolean = false,
    val deliveredOn: LocalDate? = null,
)

enum class PortalCampKind { FERIAS_DESPORTIVAS, COLONIAS }

data class PortalCamp(
    val id: UUID,
    val kind: PortalCampKind,
    val edition: String,
    val startDate: LocalDate,
    val endDate: LocalDate,
    val childName: String,
    val athleteId: UUID?,
    val status: String,
    val waitlisted: Boolean,
    val amount: BigDecimal,
    /** Férias: UNBILLED, UNPAID, PARTIAL or PAID; null for Colónias. */
    val paymentStatus: String? = null,
    /** Férias: still to pay, and owed back by the club. */
    val amountDue: BigDecimal? = null,
    val refundPending: BigDecimal? = null,
    /** Férias: the booked days (or, on the waiting list, the days waited for). */
    val days: List<LocalDate> = emptyList(),
    /** Férias: a place offered from the waiting list, to accept or refuse by its deadline. */
    val offer: PortalFeriasOffer? = null,
)

data class PortalFeriasOffer(
    val id: UUID,
    val days: List<LocalDate>,
    val expiresAt: Instant,
)

/** The parent's answer to a waiting-list offer: the days they take; the others are refused. */
data class PortalOfferAnswer(
    val acceptedDays: List<LocalDate> = emptyList(),
)

/** What the family can do about the holiday camps now; the portal shows the section only if any. */
data class PortalCampOptions(
    /** An open Férias Desportivas edition that one of the children is of age for. */
    val feriasDesportivas: Boolean,
    /** An open Colónias edition and a child in a school year it takes. */
    val colonias: Boolean,
    /** The family has booked a camp before, so the section has something to show. */
    val hasBookings: Boolean,
)

data class PortalCalendarResponse(
    val from: LocalDate,
    val to: LocalDate,
    val entries: List<PortalCalendarEntry>,
    val blackouts: List<PortalBlackout>,
)

data class PortalCalendarEntry(
    val type: TeamEventType,
    val title: String,
    val startsAt: Instant,
    val endsAt: Instant,
    val location: String?,
    val athletes: List<PortalCalendarAthlete>,
    val game: PortalGame?,
)

data class PortalCalendarAthlete(val id: UUID, val name: String, val photoUrl: String? = null)

/** [competition] and [resultsUrl] are left out of a friendly. */
data class PortalGame(
    val opponent: String,
    val homeAway: HomeAway,
    val venue: String?,
    val competition: String? = null,
    val resultsUrl: String? = null,
)

data class PortalBlackout(
    val name: String,
    val startDate: LocalDate,
    val endDate: LocalDate,
    val activities: List<String>,
)

data class PortalSeasonsResponse(val active: String?, val seasons: List<String>)

/** The parent's own data as the portal edits it; the sign-in email changes only by request. */
// Phone, NIF, CC and postal code are checked in ParentSelfEditService, and only when changed: an old
// record may hold a value from before these checks, which must not block saving another field.
data class PortalParentUpdate(
    @field:NotNull
    val version: Long?,

    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    val name: String,

    @field:Size(max = 9)
    val phone: String? = null,

    @field:Size(max = 9)
    val nif: String? = null,

    @field:Size(max = 14)
    val cc: String? = null,
    val idDocumentType: IdDocumentType? = null,

    val ccValidity: LocalDate? = null,

    @field:Pattern(
        regexp = "^(PAI|MAE|TUTOR|OUTRO)$",
        message = Messages.PARENT_RELATION_INVALID,
    )
    val relation: String,

    val whatsAppConsent: Boolean = false,
)

/** A child's data as the portal edits it. */
data class PortalAthleteUpdate(
    @field:NotNull
    val version: Long?,

    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    val name: String,

    @field:NotNull(message = Messages.BIRTH_DATE_REQUIRED)
    @field:Past(message = Messages.ATHLETE_BIRTH_DATE_PAST)
    val birthDate: LocalDate,

    @field:Pattern(regexp = "^[MF]$", message = Messages.ATHLETE_GENDER_INVALID)
    val gender: String,

    @field:Size(max = 50)
    val schoolYear: String? = null,

    @field:Size(max = 9)
    val nif: String? = null,

    @field:Size(max = 14)
    val cc: String? = null,
    val idDocumentType: IdDocumentType? = null,

    val ccValidity: LocalDate? = null,

    @field:Size(max = 255)
    val address: String? = null,

    @field:Size(max = 10)
    val zipCode: String? = null,

    @field:Size(max = 100)
    val city: String? = null,

    @field:Size(max = 9)
    val phone: String? = null,
)

data class PortalEmailChangeRequest(
    @field:NotBlank(message = Messages.PARENT_EMAIL_REQUIRED)
    @field:Email(message = Messages.PARENT_EMAIL_INVALID)
    @field:Size(max = 255)
    val email: String,

    @field:Size(max = 500)
    val note: String? = null,
)

data class PortalConsentUpdate(
    val image: Boolean? = null,
    /** Answering pending consents: both must be true. */
    val cancel: Boolean? = null,
    val data: Boolean? = null,
)

data class PortalUploadRequest(
    @field:Pattern(regexp = "^(PHOTO|CITIZEN_CARD)$", message = Messages.UPLOAD_NOT_ALLOWED)
    val docType: String,

    @field:NotBlank
    @field:Size(max = 255)
    val fileName: String,

    @field:NotBlank
    val contentType: String,

    @field:NotNull
    val fileSize: Long?,
)

/** The guardian's own Cartão de Cidadão; nothing else of theirs is uploaded from the portal. */
data class PortalOwnCardUploadRequest(
    @field:NotBlank
    @field:Size(max = 255)
    val fileName: String,

    @field:NotBlank
    val contentType: String,

    @field:jakarta.validation.constraints.NotNull
    val fileSize: Long?,
)

data class PortalUploadConfirm(
    /** Required for a Cartão de Cidadão: the new card's expiry date. */
    val ccValidity: LocalDate? = null,
)
