package pt.adcca.controller.dto

import jakarta.validation.Valid
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.util.UUID
import pt.adcca.model.enums.Gender

/** What archiving the athlete would do: the live enrollments it cancels and what to warn about. */
data class AthleteArchivePreview(
    val athleteName: String,
    val enrollments: List<ArchivedEnrollmentPreview>,
    /** Camp enrollments / equipment orders still in progress: not cancelled, only listed. */
    val pendingPurchases: List<String>,
    /** True when this is the parent's last active athlete, so the parent is archived too. */
    val parentArchived: Boolean,
)

data class ArchivedEnrollmentPreview(
    val enrollmentId: String,
    val label: String,
    val status: String,
    /** Issued invoices from this month on that carry the enrollment, with the allowed decisions. */
    val invoices: List<InvoiceToSettle>,
)

/** The admin's per-invoice decision for each enrollment being cancelled; invoices not named are kept. */
data class ArchiveAthleteRequest(
    val enrollments: List<@Valid EnrollmentInvoiceAdjustments> = emptyList(),
)

data class EnrollmentInvoiceAdjustments(
    @field:NotNull
    val enrollmentId: UUID,
    val adjustments: List<@Valid InvoiceAdjustment> = emptyList(),
)

/** An active athlete with nothing live in the active season, listed before a bulk archive. */
data class InactiveAthleteResponse(
    val id: String,
    val name: String,
    val gender: Gender,
    val parentName: String,
    /** The last season the athlete had an enrollment in, if any. */
    val lastSeason: String?,
)

data class ArchiveInactiveRequest(
    @field:Size(min = 1, max = MAX_BULK_ARCHIVE)
    val athleteIds: List<UUID>,
)

data class ArchiveInactiveResponse(val archived: Int)

const val MAX_BULK_ARCHIVE = 1000
