package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

/** The coach's settings for one team's season: when training runs, and whether players check in. */
@Entity
@Table(name = "team_seasons")
class TeamSeason(

    @Column(name = "team_id", nullable = false, unique = true)
    var teamId: UUID,

    @Column(name = "training_start", nullable = false)
    var trainingStart: LocalDate,

    @Column(name = "training_end", nullable = false)
    var trainingEnd: LocalDate,

    /** When the trainings were first generated; the calendar is never regenerated on its own. */
    @Column(name = "generated_at")
    var generatedAt: Instant? = null,

    @Column(name = "wellness_enabled", nullable = false)
    var wellnessEnabled: Boolean = false,

) : BaseEntity()
