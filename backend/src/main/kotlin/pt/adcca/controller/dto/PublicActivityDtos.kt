package pt.adcca.controller.dto

/**
 * Condensed activity group shown to parents in the enrollment form.
 * Groups activities by sport + levelGroup.
 */
data class ActivityGroupResponse(
    val sport: String,
    val sportKey: String,
    val levelGroup: String,
    val levelDisplayName: String,
    val program: String,
    val programKey: String,
    val price: Double,
    val location: String,
    val birthYears: List<Int>,
    val schoolYears: List<SchoolYearPublicResponse>,
    val scheduleOptions: List<ScheduleOptionResponse>,
    val note: String?,
    val insuranceFee: Double?,
    val annualEnrollmentFee: Double?,
)

data class SchoolYearPublicResponse(
    val key: String,
    val displayName: String,
)

/**
 * One schedule option (from one team/activity) — shown without team label.
 */
data class ScheduleOptionResponse(
    val slots: List<ScheduleSlotPublicResponse>,
)

data class ScheduleSlotPublicResponse(
    val weekday: String,
    val weekdayKey: String,
    val startTime: String,
    val endTime: String,
)
