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

    /** Waiting days got a place, held until the parent answers in the portal. */
    OFFERED,

    /** The parent didn't answer an offer in time: those days left the waiting list. */
    OFFER_EXPIRED,

    /** Billing failed earlier and the admin billed the booking again: here is how to pay. */
    BILLED,
}

/**
 * Published when Férias bookings change in a way that may change what is owed. Handled after
 * commit: each booking is billed (or refunded) for the difference, and each family gets one email
 * about all of its bookings in the change.
 */
data class FeriasBookingChangedEvent(
    val bookingIds: List<UUID>,
    val change: FeriasChange,
    /** Siblings booked together on one form: their first charges share one invoice. */
    val joint: Boolean = false,
)
