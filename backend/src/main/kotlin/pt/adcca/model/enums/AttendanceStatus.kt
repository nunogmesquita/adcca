package pt.adcca.model.enums

/** How an athlete took part in a training session. */
enum class AttendanceStatus {
    PRESENT, ABSENT, EXCUSED, LATE, INJURED;

    /** Whether the athlete trained, so an effort score makes sense. */
    val trained: Boolean get() = this == PRESENT || this == LATE
}
