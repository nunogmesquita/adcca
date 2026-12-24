package pt.adcca.controller.dto

import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.IdDocumentType

/**
 * Everything the admin notification bell shows, one section per alert type. [badgeCount] counts
 * only items that need the admin to act now.
 */
data class AdminNotificationsResponse(
    val badgeCount: Int,
    val duplicates: NotificationSection<DuplicateReviewResponse>,
    val ccExpiry: NotificationSection<CcExpiryNotification>,
    val teamCcExpiry: NotificationSection<TeamCcExpiryNotification>,
    /** Main guardians of enrolled athletes whose CC expired or expires soon. */
    val guardianCcExpiry: NotificationSection<GuardianCcExpiryNotification>,
    val waitlist: NotificationSection<WaitlistNotification>,
    val cancelledToSettle: NotificationSection<CancelledToSettleNotification>,
    val parentArchived: NotificationSection<ParentArchivedNotification>,
    /** Archived EEs brought back by a new sign-up (a camp or a club enrolment). Informative only. */
    val parentReactivated: NotificationSection<ParentReactivatedNotification> = NotificationSection(0, emptyList()),
    val kitsAbovePrice: NotificationSection<KitAbovePriceNotification>,
    /** Athletes in an activity with teams but in none of them. Shown on the dashboard, not in the badge. */
    val unplaced: NotificationSection<UnplacedAthleteNotification>,
    val parentChanges: NotificationSection<ParentChangeNotification>,
    val emailChangeRequests: NotificationSection<EmailChangeRequestNotification>,
    /** "Tem irmãos" declared on the form with no sibling found. */
    val siblingClaims: NotificationSection<DiscountClaimNotification>,
    /** "Filho(a) de treinador" declared on the form and not confirmed. */
    val coachChildClaims: NotificationSection<DiscountClaimNotification>,
    /** "Filho(a) de educador(a)" answered on a form: it already counts, for an admin to confirm or reject. */
    val educatorChildClaims: NotificationSection<DiscountClaimNotification> = NotificationSection(0, emptyList()),
    /** Games that ended more than 3 hours ago without a score. */
    val gamesMissingResult: NotificationSection<GameResultMissingNotification>,
    /** Camp places whose billing failed, to bill again. */
    val campBillingGaps: NotificationSection<CampBillingGapNotification> = NotificationSection(0, emptyList()),
    /** Camp money owed back by hand: Férias days removed, bookings or Colónias places cancelled after paying. */
    val campRefunds: NotificationSection<CampRefundNotification> = NotificationSection(0, emptyList()),
    /** Férias sibling discounts claimed on the form, for the admin to link or turn down. */
    val feriasSiblingClaims: NotificationSection<FeriasSiblingClaimNotification> = NotificationSection(0, emptyList()),
    /** Férias "child of an educator" answers given on the form, for the admin to check. */
    val feriasEducatorClaims: NotificationSection<FeriasSiblingClaimNotification> = NotificationSection(0, emptyList()),
    /** Loja orders paid and not started on yet. */
    val shopOrders: NotificationSection<ShopOrderNotification> = NotificationSection(0, emptyList()),
    /** Money owed back to Loja buyers, to pay by hand. */
    val shopRefunds: NotificationSection<ShopRefundNotification> = NotificationSection(0, emptyList()),
)

/** A paid Loja order; it clears once the admin moves it on from Registada. */
data class ShopOrderNotification(
    val orderId: String,
    val orderNumber: String,
    /** Null once the buyer's data was erased. */
    val buyerName: String?,
    val amount: java.math.BigDecimal,
)

/** A Loja refund the club still has to make; it clears once marked as done. */
data class ShopRefundNotification(
    val refundId: String,
    val orderId: String,
    val orderNumber: String,
    val buyerName: String?,
    val amount: java.math.BigDecimal,
)

data class FeriasSiblingClaimNotification(
    val enrollmentId: String,
    val childName: String,
    val parentName: String,
    val editionName: String,
)

/**
 * A camp place whose billing failed: [amount] still to charge (or to refund, when negative). It
 * clears once the admin bills it again. [kind] is FERIAS or COLONIAS.
 */
data class CampBillingGapNotification(
    val kind: String,
    val enrollmentId: String,
    val childName: String,
    val parentName: String,
    val editionName: String,
    val amount: java.math.BigDecimal,
)

/** A camp refund the club still has to make; it clears once marked refunded. */
data class CampRefundNotification(
    val refundId: String,
    /** FERIAS or COLONIAS. */
    val kind: String,
    val enrollmentId: String,
    val childName: String,
    val editionName: String,
    val amount: java.math.BigDecimal,
)

/** A game played with no result typed yet; it clears as soon as someone saves the score. */
data class GameResultMissingNotification(
    val eventId: String,
    val teamId: String,
    val teamName: String,
    val sport: String,
    val opponent: String,
    val startsAt: String,
)

/** A discount a parent declared on the enrolment form that an admin has to confirm or reject. */
data class DiscountClaimNotification(
    val athleteId: String,
    val athleteName: String,
    val athleteGender: Gender,
    val parentId: String,
    val parentName: String,
)

/** A cancelled enrollment whose already-issued invoices still carry its charges. */
data class CancelledToSettleNotification(
    val enrollmentId: String,
    val athleteId: String,
    val athleteName: String,
    val activity: String,
    val cancelledAt: String,
    val invoiceCount: Int,
)

/** An athlete the parent archived by removing their last activity. Informative only. */
data class ParentArchivedNotification(
    val athleteId: String,
    val athleteName: String,
    val archivedAt: String,
)

/** An archived EE who signed up again with the same email and is active again. Informative only. */
data class ParentReactivatedNotification(
    val parentId: String,
    val parentName: String,
    val reactivatedAt: String,
)

/** A kit that costs more than its items would one by one. */
data class KitAbovePriceNotification(
    val name: String,
    val price: java.math.BigDecimal,
    val itemsTotal: java.math.BigDecimal,
)

/** An athlete enrolled in an activity with teams, waiting for the admin to choose one. */
data class UnplacedAthleteNotification(
    val enrollmentId: String,
    val athleteId: String,
    val athleteName: String,
    val sport: String,
    val level: String,
)

/** An athlete waiting for a place in an activity, with their place in the queue. */
data class WaitlistNotification(
    val enrollmentId: String,
    val athleteId: String,
    val athleteName: String,
    val activity: String,
    /** 1-based place in the activity's queue (oldest request first). */
    val position: Int,
)

/** An athlete whose CC has expired (EXPIRED) or expires soon (EXPIRING). */
data class CcExpiryNotification(
    val athleteId: String,
    val athleteName: String,
    val ccValidity: String,
    val status: String,
    val idDocumentType: IdDocumentType = IdDocumentType.CITIZEN_CARD,
    /** When the parent was last asked for a new CC, or null. */
    val renewalRequestedAt: String?,
)

/** A coach or staff member whose CC has expired (EXPIRED) or expires soon (EXPIRING). */
data class TeamCcExpiryNotification(
    val coachId: String,
    val coachName: String,
    val kind: String,
    val ccValidity: String,
    val status: String,
)

data class GuardianCcExpiryNotification(
    val parentId: String,
    val parentName: String,
    val ccValidity: String,
    val status: String,
    val idDocumentType: IdDocumentType = IdDocumentType.CITIZEN_CARD,
)

/** Result of asking a parent for a new CC. [emailSent] is false when email is disabled. */
data class CcRenewalRequestResponse(
    val requestedAt: String,
    val emailSent: Boolean,
)

/** One bell section. [items] may be capped; [total] is the full count. */
data class NotificationSection<T>(
    val total: Int,
    val items: List<T>,
)

/** A parent's own change to the family's data, waiting for an admin to look at it. */
data class ParentChangeNotification(
    val id: String,
    val parentId: String,
    val parentName: String,
    val athleteId: String?,
    val athleteName: String?,
    val kind: String,
    val fields: List<String>,
    /** The new birth date no longer fits one of the child's activities. */
    val outOfAgeGroup: Boolean,
    val createdAt: String?,
)

/** A parent's request to change their sign-in email. */
data class EmailChangeRequestNotification(
    val id: String,
    val parentId: String,
    val parentName: String,
    val currentEmail: String,
    val requestedEmail: String,
    val note: String?,
    val createdAt: String?,
)
