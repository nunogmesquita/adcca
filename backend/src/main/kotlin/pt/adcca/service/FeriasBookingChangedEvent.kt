package pt.adcca.service

import java.util.UUID

/** What happened to Férias bookings, which decides the email the family gets. */
enum class FeriasChange {
    /** Booked (some days may be waiting for a place). */
    CONFIRMED,

    /** Booked, but every day is full: only on the waiting list. */
    WAITLISTED,

    /** Days added or removed, or the price changed. */
    CHANGED,

    /** Waiting days got a place. */
    PROMOTED,

    /** Cancelled. */
    CANCELLED,

    /** The sibling discount no longer applies (claim turned down, or the sibling left). */
    DISCOUNT_REMOVED,
}

/**
 * Published when Férias bookings change in a way that may change what is owed. Handled after
 * commit: each booking is billed (or refunded) for the difference, and each family gets one email
 * about all of its bookings in the change.
 */
data class FeriasBookingChangedEvent(val bookingIds: List<UUID>, val change: FeriasChange)
