package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import java.util.UUID
import pt.adcca.model.enums.MeasurementKind

/** Something a physical assessment measures, with its unit and which direction is better. */
@Entity
@Table(name = "metric_definitions")
class MetricDefinition(

    @Column(nullable = false, unique = true, length = 30)
    var code: String,

    @Column(nullable = false, length = 80)
    var name: String,

    @Column(length = 20)
    var unit: String? = null,

    @Column(name = "higher_is_better", nullable = false)
    var higherIsBetter: Boolean,

    /** Weight and height are also recorded as measurements of the athlete. */
    @Enumerated(EnumType.STRING)
    @Column(name = "measurement_kind", length = 10)
    var measurementKind: MeasurementKind? = null,

    @Column(nullable = false)
    var builtin: Boolean = false,

    @Column(name = "created_by")
    var createdBy: UUID? = null,

    /** What it measures; like the three below, written by the coach who added the test. */
    @Column(columnDefinition = "text")
    var purpose: String? = null,

    /** How it is run, one step per line. */
    @Column(columnDefinition = "text")
    var steps: String? = null,

    @Column(columnDefinition = "text")
    var material: String? = null,

    /** What results to expect. */
    @Column(columnDefinition = "text")
    var expected: String? = null,

) : BaseEntity()
