package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Embeddable
import jakarta.persistence.EmbeddedId
import jakarta.persistence.Entity
import jakarta.persistence.Table
import jakarta.persistence.Version
import java.io.Serializable
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID

/** A dated testing session of a team. */
@Entity
@Table(name = "assessments")
class Assessment(

    @Column(name = "team_id", nullable = false)
    var teamId: UUID,

    @Column(name = "assessed_on", nullable = false)
    var assessedOn: LocalDate,

    @Column(length = 120)
    var title: String? = null,

    @Column(name = "created_by")
    var createdBy: UUID? = null,

    @Column(name = "updated_by")
    var updatedBy: UUID? = null,

) : BaseEntity() {

    /** Two coaches saving the same session: the second is refused instead of overwriting. */
    @Version
    @Column(nullable = false)
    var version: Long = 0
}

@Embeddable
data class AssessmentValueId(
    @Column(name = "assessment_id")
    var assessmentId: UUID = UUID.randomUUID(),
    @Column(name = "athlete_id")
    var athleteId: UUID = UUID.randomUUID(),
    @Column(name = "metric_id")
    var metricId: UUID = UUID.randomUUID(),
) : Serializable

/** One athlete's result of one metric in an assessment. */
@Entity
@Table(name = "assessment_values")
class AssessmentValue(
    @EmbeddedId
    var id: AssessmentValueId,
    @Column(nullable = false, precision = 10, scale = 2)
    var value: BigDecimal,
)
