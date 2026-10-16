package pt.adcca.controller.dto

/**
 * Everything the admin notification bell shows, one section per alert type. [badgeCount] counts
 * only items that need the admin to act now.
 */
data class AdminNotificationsResponse(
    val badgeCount: Int,
    val duplicates: NotificationSection<DuplicateReviewResponse>,
    val ccExpiry: NotificationSection<CcExpiryNotification>,
    val licenseExpiry: NotificationSection<LicenseExpiryNotification>,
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

/**
 * A coaching licence that has expired (EXPIRED) or expires within 30 days (EXPIRING). A coach with
 * both a TPTD and a UEFA licence in that state appears once for each.
 */
data class LicenseExpiryNotification(
    val coachId: String,
    val coachName: String,
    /** TPTD or UEFA. */
    val licenseType: String,
    val licenseValidUntil: String,
    val status: String,
)
