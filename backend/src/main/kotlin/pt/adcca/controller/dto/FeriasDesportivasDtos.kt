package pt.adcca.controller.dto

import com.fasterxml.jackson.annotation.JsonProperty
import jakarta.validation.constraints.AssertTrue
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.math.BigDecimal
import java.time.LocalDate
import pt.adcca.controller.dto.validation.PtNif
import pt.adcca.error.Messages

// --- Edition DTOs ---

data class CreateFeriasDesportivasEditionRequest(
    @field:NotBlank(message = Messages.NAME_REQUIRED)
    val name: String,

    @field:NotBlank(message = Messages.FERIAS_TYPE_REQUIRED)
    val type: String,

    @field:NotNull(message = Messages.START_DATE_REQUIRED)
    val startDate: LocalDate,

    @field:NotNull(message = Messages.END_DATE_REQUIRED)
    val endDate: LocalDate,

    @field:NotBlank(message = Messages.SEASON_REQUIRED)
    val season: String,

    @field:Size(max = 2000)
    val observations: String? = null,

    @field:Min(value = 1, message = Messages.CAPACITY_MIN)
    val maxCapacity: Int? = null,

    val waitlistEnabled: Boolean? = null,

    @field:jakarta.validation.constraints.PositiveOrZero(message = Messages.PRICE_NOT_NEGATIVE)
    val pricePerDayAthlete: BigDecimal? = null,

    @field:jakarta.validation.constraints.PositiveOrZero(message = Messages.PRICE_NOT_NEGATIVE)
    val pricePerDayNonAthlete: BigDecimal? = null,

    @field:jakarta.validation.constraints.PositiveOrZero(message = Messages.PRICE_NOT_NEGATIVE)
    val pricePerWeekAthlete: BigDecimal? = null,

    @field:jakarta.validation.constraints.PositiveOrZero(message = Messages.PRICE_NOT_NEGATIVE)
    val pricePerWeekNonAthlete: BigDecimal? = null,

    @field:jakarta.validation.constraints.PositiveOrZero(message = Messages.PRICE_NOT_NEGATIVE)
    val pricePerEditionAthlete: BigDecimal? = null,

    @field:jakarta.validation.constraints.PositiveOrZero(message = Messages.PRICE_NOT_NEGATIVE)
    val pricePerEditionNonAthlete: BigDecimal? = null,

    @field:jakarta.validation.constraints.DecimalMin(value = "1", message = Messages.FERIAS_SIBLING_PERCENT)
    @field:jakarta.validation.constraints.DecimalMax(value = "100", message = Messages.FERIAS_SIBLING_PERCENT)
    val siblingDiscountPercent: BigDecimal? = null,

    @field:jakarta.validation.constraints.DecimalMin(value = "1", message = Messages.FERIAS_EDUCATOR_PERCENT)
    @field:jakarta.validation.constraints.DecimalMax(value = "100", message = Messages.FERIAS_EDUCATOR_PERCENT)
    val educatorDiscountPercent: BigDecimal? = null,

    val dailyPrograms: List<DailyProgramDto>? = null,
)

data class UpdateFeriasDesportivasEditionRequest(
    @field:NotBlank(message = Messages.NAME_REQUIRED)
    val name: String,

    @field:NotNull(message = Messages.START_DATE_REQUIRED)
    val startDate: LocalDate,

    @field:NotNull(message = Messages.END_DATE_REQUIRED)
    val endDate: LocalDate,

    @field:NotBlank(message = Messages.SEASON_REQUIRED)
    val season: String,

    @field:Size(max = 2000)
    val observations: String? = null,

    @field:Min(value = 1, message = Messages.CAPACITY_MIN)
    val maxCapacity: Int? = null,

    val waitlistEnabled: Boolean? = null,

    @field:jakarta.validation.constraints.PositiveOrZero(message = Messages.PRICE_NOT_NEGATIVE)
    val pricePerDayAthlete: BigDecimal? = null,

    @field:jakarta.validation.constraints.PositiveOrZero(message = Messages.PRICE_NOT_NEGATIVE)
    val pricePerDayNonAthlete: BigDecimal? = null,

    @field:jakarta.validation.constraints.PositiveOrZero(message = Messages.PRICE_NOT_NEGATIVE)
    val pricePerWeekAthlete: BigDecimal? = null,

    @field:jakarta.validation.constraints.PositiveOrZero(message = Messages.PRICE_NOT_NEGATIVE)
    val pricePerWeekNonAthlete: BigDecimal? = null,

    @field:jakarta.validation.constraints.PositiveOrZero(message = Messages.PRICE_NOT_NEGATIVE)
    val pricePerEditionAthlete: BigDecimal? = null,

    @field:jakarta.validation.constraints.PositiveOrZero(message = Messages.PRICE_NOT_NEGATIVE)
    val pricePerEditionNonAthlete: BigDecimal? = null,

    @field:jakarta.validation.constraints.DecimalMin(value = "1", message = Messages.FERIAS_SIBLING_PERCENT)
    @field:jakarta.validation.constraints.DecimalMax(value = "100", message = Messages.FERIAS_SIBLING_PERCENT)
    val siblingDiscountPercent: BigDecimal? = null,

    @field:jakarta.validation.constraints.DecimalMin(value = "1", message = Messages.FERIAS_EDUCATOR_PERCENT)
    @field:jakarta.validation.constraints.DecimalMax(value = "100", message = Messages.FERIAS_EDUCATOR_PERCENT)
    val educatorDiscountPercent: BigDecimal? = null,

    val dailyPrograms: List<DailyProgramDto>? = null,
)

data class DailyProgramDto(
    val date: LocalDate,
    val programName: String? = null,
    val closed: Boolean = false,
)

data class FeriasDesportivasEditionResponse(
    val id: String,
    val name: String,
    val type: String,
    val startDate: String,
    val endDate: String,
    val season: String,
    @field:Size(max = 2000)
    val observations: String?,
    val maxCapacity: Int?,
    @get:JsonProperty("waitlistEnabled")
    val waitlistEnabled: Boolean,
    @get:JsonProperty("isOpen")
    val isOpen: Boolean,
    val enrollmentCount: Long,
    val pricePerDayAthlete: BigDecimal?,
    val pricePerDayNonAthlete: BigDecimal?,
    val pricePerWeekAthlete: BigDecimal?,
    val pricePerWeekNonAthlete: BigDecimal?,
    val pricePerEditionAthlete: BigDecimal?,
    val pricePerEditionNonAthlete: BigDecimal?,
    /** Percentage off for siblings booked in the edition; null when it offers none. */
    val siblingDiscountPercent: BigDecimal?,
    /** Percentage off for children of educators of the Colégio; null when it offers none. */
    val educatorDiscountPercent: BigDecimal?,
    val dailyPrograms: List<DailyProgramResponse>,
    val holidays: List<HolidayResponse>,
    /** Confirmed children on each day that has any; the capacity ([maxCapacity]) is per day. */
    val days: List<DayTakenResponse>,
    /** A signed link to the Cartaz; null when the edition has none. */
    val posterUrl: String?,
    val createdAt: String?,
)

data class DailyProgramResponse(
    val id: String,
    val date: String,
    val programName: String?,
    val closed: Boolean,
)

data class DayTakenResponse(
    val date: String,
    val taken: Int,
)

/** A national holiday on a weekday of the edition: never bookable. */
data class HolidayResponse(
    val date: String,
    val name: String,
)

// --- Enrollment DTOs ---

data class CreateFeriasDesportivasEnrollmentRequest(
    @field:NotBlank(message = Messages.EDITION_ID_REQUIRED)
    val editionId: String,

    val parentId: String? = null,

    val athleteId: String? = null,

    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    val childName: String,

    @field:NotNull(message = Messages.BIRTH_DATE_REQUIRED)
    val childBirthDate: LocalDate,

    @field:Size(max = 9)
    @field:PtNif
    val childNif: String? = null,

    val isAdccaAthlete: Boolean = false,

    val selectedDays: List<LocalDate>? = null,

    @field:Size(max = 2000)
    val observations: String? = null,

    /** The family has another child booked in the edition: the edition's sibling discount, if any. */
    val siblingDiscount: Boolean = false,

    /** A new child's "son or daughter of an educator of the Colégio"; an athlete's comes from their record. */
    val educatorChild: Boolean? = null,

    val parentName: String? = null,
    val parentEmail: String? = null,
    val parentPhone: String? = null,
)

data class PublicFeriasDesportivasEnrollmentRequest(
    @field:NotBlank(message = Messages.EDITION_ID_REQUIRED)
    val editionId: String,

    val athleteId: String? = null,

    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    val childName: String,

    @field:NotNull(message = Messages.BIRTH_DATE_REQUIRED)
    val childBirthDate: LocalDate,

    @field:Size(max = 9)
    @field:PtNif
    val childNif: String? = null,

    @field:AssertTrue(message = Messages.FERIAS_HEALTH_DECLARATION_REQUIRED)
    val healthDeclaration: Boolean = false,

    @field:Size(max = MAX_DAYS_ON_FORM)
    val selectedDays: List<LocalDate>? = null,

    @field:Size(max = 2000)
    val observations: String? = null,

    /** The family has another child booked in the edition: the edition's sibling discount, if any. */
    val siblingDiscount: Boolean = false,

    /** A new child's "son or daughter of an educator of the Colégio"; an athlete's comes from their record. */
    val educatorChild: Boolean? = null,

    /** Brothers and sisters signed up on the same form (a handful at most). */
    @field:jakarta.validation.Valid
    @field:Size(max = MAX_SIBLINGS_ON_FORM)
    val siblings: List<PublicFeriasSibling>? = null,

    @field:Size(max = 255)
    val parentName: String? = null,

    @field:jakarta.validation.constraints.Email
    @field:Size(max = 255)
    val parentEmail: String? = null,

    // The same Portuguese mobile the Colónias and enrolment forms take.
    @field:jakarta.validation.constraints.Pattern(regexp = "^$|^9\\d{8}$", message = Messages.PHONE_INVALID)
    val parentPhone: String? = null,
)

/** More brothers and sisters than any family signs up at once: refused as a bad request. */
const val MAX_SIBLINGS_ON_FORM = 6

/** More days than any edition has. */
private const val MAX_DAYS_ON_FORM = 366

/** A brother or sister signed up on the same form: days of their own, billed together. */
data class PublicFeriasSibling(
    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    val childName: String,

    @field:NotNull(message = Messages.BIRTH_DATE_REQUIRED)
    val childBirthDate: LocalDate,

    @field:NotBlank(message = Messages.FERIAS_CHILD_NIF_REQUIRED)
    @field:Size(max = 9)
    @field:PtNif
    val childNif: String,

    /** Son or daughter of an educator of the Colégio, when the edition has that discount. */
    val educatorChild: Boolean? = null,

    @field:jakarta.validation.constraints.NotEmpty(message = Messages.FERIAS_EDITION_TIMEFRAME)
    @field:Size(max = MAX_DAYS_ON_FORM)
    val selectedDays: List<LocalDate>,
)

data class FeriasDesportivasEnrollmentResponse(
    val id: String,
    val editionId: String,
    val editionName: String,
    val parentId: String,
    val parentName: String,
    val parentEmail: String,
    val athleteId: String?,
    val childName: String,
    val childBirthDate: String,
    val childNif: String?,
    @get:JsonProperty("isAdccaAthlete")
    val isAdccaAthlete: Boolean,
    val selectedTiers: List<SelectedTierResponse>,
    val selectedDays: List<String>,
    val totalAmount: BigDecimal,
    val billingMonth: String,
    val status: String,
    @get:JsonProperty("waitlisted")
    val waitlisted: Boolean,
    @field:Size(max = 2000)
    val observations: String?,
    val createdAt: String?,
    /** UNBILLED, UNPAID, PARTIAL or PAID, from the booking's own invoices. */
    val paymentStatus: String,
    val amountPaid: BigDecimal,
    val amountDue: BigDecimal,
    /** Owed back by hand and not refunded yet. */
    val refundPending: BigDecimal,
    /** Not 0 when billing failed: the admin bills the booking again. */
    val billingToSettle: BigDecimal = BigDecimal.ZERO,
    /** The booking's payment notes (live invoices), oldest first. */
    val invoiceIds: List<String> = emptyList(),
    @get:JsonProperty("siblingDiscount")
    val siblingDiscount: Boolean,
    val discountPercent: BigDecimal?,
    /** The price before the sibling discount. */
    val grossAmount: BigDecimal?,
    /** PENDING, LINKED or REJECTED; null when never claimed. */
    val siblingClaimStatus: String?,
    /** The brothers and sisters linked with this child in the edition. */
    val siblings: List<FeriasSiblingRef>,
    @get:JsonProperty("educatorDiscount")
    val educatorDiscount: Boolean = false,
    val educatorDiscountPercent: BigDecimal? = null,
    /** PENDING, CONFIRMED or REJECTED; null when not claimed. */
    val educatorClaimStatus: String? = null,
)

/** A child on the edition's waiting list, with the place offered to them if any. */
data class FeriasWaitingResponse(
    val enrollmentId: String,
    val childName: String,
    val parentName: String,
    /** The days waited for, offered ones included. */
    val days: List<String>,
    val offerDays: List<String>,
    val offerExpiresAt: String?,
    val createdAt: String?,
)

data class FeriasSiblingRef(
    val enrollmentId: String,
    val childName: String,
    val parentName: String,
    /** As a candidate: already in this child's sibling group. */
    val linked: Boolean = false,
)

data class FeriasLinkSiblingsRequest(
    @field:jakarta.validation.constraints.NotEmpty(message = Messages.FERIAS_SIBLINGS_SAME_EDITION)
    val siblingIds: List<java.util.UUID>,
)

/** The admin's new days (and rate) for a booking. */
data class FeriasChangeRequest(
    @field:jakarta.validation.constraints.NotEmpty(message = Messages.FERIAS_NO_DAYS_LEFT)
    val selectedDays: List<LocalDate>,
    @get:JsonProperty("isAdccaAthlete")
    val isAdccaAthlete: Boolean,
)

/** What a change or a cancellation would do to the booking's payments. */
data class FeriasPaymentPreviewResponse(
    val oldTotal: BigDecimal,
    val newTotal: BigDecimal,
    val paid: BigDecimal,
    val unpaidBefore: BigDecimal,
    val unpaidAfter: BigDecimal,
    val newInvoice: BigDecimal,
    val refund: BigDecimal,
    /** Added days with no place left: the change would be refused. */
    val fullDays: List<String> = emptyList(),
)

data class UpdateFeriasDesportivasEnrollmentRequest(
    @field:NotBlank(message = Messages.NAME_REQUIRED)
    @field:Size(max = 255)
    val childName: String,

    @field:NotNull(message = Messages.BIRTH_DATE_REQUIRED)
    val childBirthDate: LocalDate,

    @field:Size(max = 9)
    @field:PtNif
    val childNif: String? = null,

    @field:Size(max = 2000)
    val observations: String? = null,
)

data class SelectedTierResponse(
    val tierId: String,
    val label: String,
    val quantity: Int,
    val unitPrice: BigDecimal,
)
