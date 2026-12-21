package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import jakarta.persistence.Version
import java.util.UUID
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

/** An objective of a session, linked to the princípio it works on. */
data class UtGoal(val text: String = "", val principle: String? = null)

/** The UEFA C quick review after a session, each answer from 1 to 5. */
data class UtReview(
    val enjoyed: Int? = null,
    val improved: Int? = null,
    val playerObjectives: Int? = null,
    val sessionObjectives: Int? = null,
)

/** The plan of one training session; with no session it is a named template the whole club can use. */
@Entity
@Table(name = "ut_plans")
class UtPlan(

    @Column(name = "event_id")
    var eventId: UUID? = null,

    @Column(name = "template_name", length = 120)
    var templateName: String? = null,

    /** The sport a template is for; null for a session's plan. */
    @Column(name = "template_sport", length = 50)
    var templateSport: String? = null,

    @Column(columnDefinition = "text")
    var objectives: String? = null,

    @Column(columnDefinition = "text")
    var material: String? = null,

    @Column(columnDefinition = "text")
    var observations: String? = null,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    var goals: List<UtGoal> = emptyList(),

    @Column(name = "physical_emphasis", length = 60)
    var physicalEmphasis: String? = null,

    @Column(name = "actual_minutes")
    var actualMinutes: Int? = null,

    /** Futsal: the goalkeepers' exercises run in their own lane beside the field players'. */
    @Column(name = "split_goalkeepers", nullable = false)
    var splitGoalkeepers: Boolean = true,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    var review: UtReview = UtReview(),

    @Column(name = "created_by")
    var createdBy: UUID? = null,

    @Column(name = "updated_by")
    var updatedBy: UUID? = null,

) : BaseEntity() {

    /** Two coaches saving the same plan: the second is refused instead of overwriting. */
    @Version
    @Column(nullable = false)
    var version: Long = 0
}

/** An exercise of a plan: a snapshot of the content, so editing the library never rewrites a plan. */
@Entity
@Table(name = "ut_plan_exercises")
class UtPlanExercise(

    @Column(name = "plan_id", nullable = false)
    var planId: UUID,

    @Column(nullable = false)
    var position: Int,

    @Column(name = "source_exercise_id")
    var sourceExerciseId: UUID? = null,

    @Column(name = "source_version")
    var sourceVersion: Int? = null,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    var content: ExerciseContent,

    /** Planned, but the coach ticked that it didn't happen. */
    @Column(name = "not_done", nullable = false)
    var notDone: Boolean = false,

) : BaseEntity()
