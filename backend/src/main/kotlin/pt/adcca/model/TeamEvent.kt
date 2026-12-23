package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import jakarta.persistence.Version
import java.time.Instant
import java.util.UUID
import pt.adcca.model.enums.TeamEventType

/** One thing on a team's calendar. Times are instants; the app shows them in Lisbon time. */
@Entity
@Table(name = "team_events")
class TeamEvent(

    @Column(name = "team_id", nullable = false)
    var teamId: UUID,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var type: TeamEventType,

    @Column(length = 120)
    var title: String? = null,

    @Column(name = "starts_at", nullable = false)
    var startsAt: Instant,

    @Column(name = "ends_at", nullable = false)
    var endsAt: Instant,

    @Column(length = 255)
    var location: String? = null,

    @Column(columnDefinition = "text")
    var notes: String? = null,

    @Column(name = "created_by")
    var createdBy: UUID? = null,

    @Column(name = "updated_by")
    var updatedBy: UUID? = null,

    /** A game whose kick-off time is not known yet: it sits at noon and never shows a time. */
    @Column(name = "time_tbd", nullable = false)
    var timeTbd: Boolean = false,

    /** True when an admin, who has no coach record, saved the event last. */
    @Column(name = "updated_by_admin", nullable = false)
    var updatedByAdmin: Boolean = false,

    /** A training whose attendance sheet asks the players' sleep, fatigue, stress and soreness. */
    @Column(nullable = false)
    var wellness: Boolean = false,

    /** Shared by the events created together as repeating every week; null for a one-off. */
    @Column(name = "series_id")
    var seriesId: UUID? = null,

    /** When the team's schedule says this training starts, even after a coach moved it; null when added by hand. */
    @Column(name = "scheduled_start")
    var scheduledStart: Instant? = null,

    /** Created from the schedule and never edited since, so it still follows the schedule. */
    @Column(nullable = false)
    var automatic: Boolean = false,

) : BaseEntity() {

    /** Two coaches editing the same event: the second save is refused instead of overwriting. */
    @Version
    @Column(nullable = false)
    var version: Long = 0
}
