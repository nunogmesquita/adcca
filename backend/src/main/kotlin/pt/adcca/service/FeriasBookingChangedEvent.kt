package pt.adcca.service

import java.util.UUID

/**
 * Published when Férias bookings change in a way that may change what is owed: booked, days added
 * or removed, promoted from the waiting list, repriced or cancelled. Handled after commit, where
 * each booking is billed (or refunded) for the difference.
 */
data class FeriasBookingChangedEvent(val bookingIds: List<UUID>)
