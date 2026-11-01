package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import java.time.LocalDate
import java.util.UUID
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

/** A team's year: before the competitive dates is pré-competitivo, after them off-season. */
@Entity
@Table(name = "team_season_plans")
class TeamSeasonPlan(

    @Column(name = "team_id", nullable = false, unique = true)
    var teamId: UUID,

    @Column(name = "competitive_start")
    var competitiveStart: LocalDate? = null,

    @Column(name = "competitive_end")
    var competitiveEnd: LocalDate? = null,

    @Column(columnDefinition = "text")
    var objectives: String? = null,

    @Column(columnDefinition = "text")
    var questions: String? = null,

) : BaseEntity()

/** A stretch of weeks with one working theme, the level coaches actually plan at. */
@Entity
@Table(name = "training_blocks")
class TrainingBlock(

    @Column(name = "team_id", nullable = false)
    var teamId: UUID,

    @Column(nullable = false, length = 120)
    var name: String,

    @Column(name = "starts_on", nullable = false)
    var startsOn: LocalDate,

    @Column(name = "ends_on", nullable = false)
    var endsOn: LocalDate,

    /** Princípio codes from the Referencial. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    var principles: List<String> = emptyList(),

    /** What the weeks of this block can pick as their objectives. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    var objectives: List<String> = emptyList(),

) : BaseEntity()

/** A week's objectives and the notes on the games around it. */
@Entity
@Table(name = "team_week_plans")
class TeamWeekPlan(

    @Column(name = "team_id", nullable = false)
    var teamId: UUID,

    /** The Monday of the week. */
    @Column(name = "week_start", nullable = false)
    var weekStart: LocalDate,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    var objectives: List<String> = emptyList(),

    @Column(name = "last_game_notes", columnDefinition = "text")
    var lastGameNotes: String? = null,

    @Column(name = "opponent_notes", columnDefinition = "text")
    var opponentNotes: String? = null,

) : BaseEntity()
