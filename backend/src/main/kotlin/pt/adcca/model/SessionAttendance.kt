package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import java.util.UUID
import pt.adcca.model.enums.AbsenceReason
import pt.adcca.model.enums.AttendanceStatus

/** One athlete's (or trial child's) attendance of one training session. */
@Entity
@Table(name = "session_attendance")
class SessionAttendance(

    @Column(name = "event_id", nullable = false)
    var eventId: UUID,

    @Column(name = "athlete_id")
    var athleteId: UUID? = null,

    /** A non-member on trial: a name and nothing else. */
    @Column(name = "trial_name", length = 100)
    var trialName: String? = null,

    /** Trains with the team although not in its squad (exceptional). */
    @Column(nullable = false)
    var guest: Boolean = false,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var status: AttendanceStatus,

    @Column(length = 500)
    var note: String? = null,

    /** Why they did not come, for the sports that ask it. */
    @Enumerated(EnumType.STRING)
    @Column(name = "absence_reason", length = 20)
    var absenceReason: AbsenceReason? = null,

    /** Perceived effort 0-10 (Borg CR-10), for those who trained. */
    @Column
    var rpe: Int? = null,

    /** How long a late athlete trained; null is the whole session. */
    @Column
    var minutes: Int? = null,

    @Column var sleep: Int? = null,
    @Column var fatigue: Int? = null,
    @Column var stress: Int? = null,
    @Column var soreness: Int? = null,

    @Column(name = "updated_by")
    var updatedBy: UUID? = null,

) : BaseEntity()
