package pt.adcca.controller.dto

/**
 * Everything the admin notification bell shows, one section per alert type. [badgeCount] counts
 * only items that need the admin to act now.
 */
data class AdminNotificationsResponse(
    val badgeCount: Int,
    val duplicates: NotificationSection<DuplicateReviewResponse>,
    val ccExpiry: NotificationSection<CcExpiryNotification>,
)

/** An athlete whose CC has expired (EXPIRED) or expires soon (EXPIRING). */
data class CcExpiryNotification(
    val athleteId: String,
    val athleteName: String,
    val ccValidity: String,
    val status: String,
)

/** One bell section. [items] may be capped; [total] is the full count. */
data class NotificationSection<T>(
    val total: Int,
    val items: List<T>,
)
