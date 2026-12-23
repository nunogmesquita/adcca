package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Embeddable
import jakarta.persistence.EmbeddedId
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import jakarta.persistence.Version
import java.io.Serializable
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes
import pt.adcca.model.enums.TestWindow

/** How a session was run, kept with its results: two set-ups don't give comparable numbers. */
data class AssessmentProtocol(
    val testVersion: String? = null,
    val startType: String? = null,
    val device: String? = null,
    val frameRate: Int? = null,
    val surface: String? = null,
    val footwear: String? = null,
    val timeOfDay: String? = null,
)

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

    @Enumerated(EnumType.STRING)
    @Column(name = "test_window", length = 12)
    var window: TestWindow? = null,

    /** The session this one repeats days later, to measure the test's own noise. */
    @Column(name = "retest_of")
    var retestOf: UUID? = null,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    var protocol: AssessmentProtocol? = null,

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

/** A test an athlete does not do in an assessment, as told apart from one still to be done. */
@Entity
@Table(name = "assessment_exemptions")
class AssessmentExemption(
    @EmbeddedId
    var id: AssessmentValueId,
)
