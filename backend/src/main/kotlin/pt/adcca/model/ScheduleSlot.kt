package pt.adcca.model

import pt.adcca.model.enums.Weekday

/**
 * Represents a single training slot: day of the week + time range.
 * Stored as JSONB array in the activities table.
 */
data class ScheduleSlot(
    val weekday: Weekday,
    val startTime: String,
    val endTime: String,
)
