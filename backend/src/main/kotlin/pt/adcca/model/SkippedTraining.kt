package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import java.time.Instant
import java.util.UUID

/** A training the schedule gives and a coach deleted: it is never created again. */
@Entity
@Table(name = "skipped_trainings")
class SkippedTraining(

    @Column(name = "team_id", nullable = false)
    var teamId: UUID,

    /** When the schedule says it starts. */
    @Column(name = "scheduled_start", nullable = false)
    var scheduledStart: Instant,

) : BaseEntity()
