package pt.adcca.service

/** What happened to a Colónias place, which decides the email the family gets. */
enum class ColoniasChange {
    /** Booked with a place. */
    CONFIRMED,

    /** Booked, but the edition is full: on the waiting list. */
    WAITLISTED,

    /** A place freed up and the waiting child got it. */
    PROMOTED,

    /** Cancelled: taken off its invoice, or owed back when paid. */
    CANCELLED,
}
