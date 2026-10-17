package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import jakarta.persistence.Version
import java.util.UUID
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

/** The plan of one training session; with no session it is a named template the whole club can use. */
@Entity
@Table(name = "ut_plans")
class UtPlan(

    @Column(name = "event_id")
    var eventId: UUID? = null,

    @Column(name = "template_name", length = 120)
    var templateName: String? = null,

    @Column(columnDefinition = "text")
    var objectives: String? = null,

    @Column(columnDefinition = "text")
    var material: String? = null,

    @Column(columnDefinition = "text")
    var observations: String? = null,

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

) : BaseEntity()
