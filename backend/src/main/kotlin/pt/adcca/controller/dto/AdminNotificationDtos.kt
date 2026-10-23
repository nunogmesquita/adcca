package pt.adcca.controller.dto

/**
 * Everything the admin notification bell shows, one section per alert type. [badgeCount] counts
 * only items that need the admin to act now.
 */
data class AdminNotificationsResponse(
    val badgeCount: Int,
    val duplicates: NotificationSection<DuplicateReviewResponse>,
    val ccExpiry: NotificationSection<CcExpiryNotification>,
    val coachChildClaims: NotificationSection<CoachChildClaimResponse>,
    val waitlist: NotificationSection<WaitlistNotification>,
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

/** A parent who says their child is a coach's child, waiting for an admin to approve or dismiss. */
data class CoachChildClaimResponse(
    val id: String,
    val parentId: String,
    val parentName: String,
    val parentEmail: String,
    val parentNif: String?,
    val createdAt: String?,
)

/** An athlete whose CC has expired (EXPIRED) or expires soon (EXPIRING). */
data class CcExpiryNotification(
    val athleteId: String,
    val athleteName: String,
    val ccValidity: String,
    val status: String,
    /** When the parent was last asked for a new CC, or null. */
    val renewalRequestedAt: String?,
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
