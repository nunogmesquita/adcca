package pt.adcca.model.enums

/** Why an athlete missed a training. The reason decides whether the absence counts as justified. */
enum class AbsenceReason {
    ILLNESS, SCHOOL, FAMILY, HOLIDAYS, NO_NOTICE,

    /** Said in the note. */
    OTHER,

    ;

    /** Not turning up without a word is a plain absence; any other reason justifies it. */
    val status: AttendanceStatus
        get() = if (this == NO_NOTICE) AttendanceStatus.ABSENT else AttendanceStatus.EXCUSED
}
