package pt.adcca.controller.dto

import java.math.BigDecimal

/**
 * Condensed activity group shown to parents in the enrollment form.
 * Groups activities by sport + level.
 */
data class ActivityGroupResponse(
    val sport: String,
    val level: String,
    val program: String,
    val price: BigDecimal,
    val location: String,
    val birthYears: List<Int>,
    val schoolYears: List<String>,
    val scheduleOptions: List<ScheduleOptionResponse>,
    val note: String?,
    val insuranceFee: BigDecimal?,
    val annualEnrollmentFee: BigDecimal?,
    /** Every activity of the group is at capacity. */
    val full: Boolean = false,
    /** A full group still takes sign-ups, onto its waiting list. */
    val waitlistEnabled: Boolean = false,
)

/**
 * One schedule option (from one team/activity) — shown without team label.
 */
data class ScheduleOptionResponse(
    val slots: List<ScheduleSlotPublicResponse>,
    /** The team these slots belong to, when the activity trains in teams on their own days. */
    val team: String? = null,
)

data class ScheduleSlotPublicResponse(
    val weekday: String,
    val startTime: String,
    val endTime: String,
)
