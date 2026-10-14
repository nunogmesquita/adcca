package pt.adcca.controller.dto

/**
 * Everything the admin notification bell shows, one section per alert type. [badgeCount] counts
 * only items that need the admin to act now.
 */
data class AdminNotificationsResponse(
    val badgeCount: Int,
    val duplicates: NotificationSection<DuplicateReviewResponse>,
)

/** One bell section. [items] may be capped; [total] is the full count. */
data class NotificationSection<T>(
    val total: Int,
    val items: List<T>,
)
