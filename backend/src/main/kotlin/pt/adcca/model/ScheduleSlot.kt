package pt.adcca.model

import pt.adcca.model.enums.CourtShare
import pt.adcca.model.enums.Weekday

/**
 * Represents a single training slot: day of the week + time range.
 * Stored as JSONB array in the activities table.
 */
data class ScheduleSlot(
    val weekday: Weekday,
    val startTime: String,
    val endTime: String,
    /** Asked by FPF's weekly map; null while nobody said. Kept on the activity's slots, not on a team's own. */
    val courtShare: CourtShare? = null,
) {
    /** The same day and hours, whatever the share of the court. */
    fun sameTimeAs(other: ScheduleSlot): Boolean = withoutShare() == other.withoutShare()

    fun withoutShare(): ScheduleSlot = copy(courtShare = null)
}
