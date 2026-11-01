package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
import pt.adcca.model.enums.MeasurementKind
import pt.adcca.model.enums.MeasurementSource

/** One height or weight reading of an athlete; the latest one is what the athlete record shows. */
@Entity
@Table(name = "athlete_measurements")
class AthleteMeasurement(

    @Column(name = "athlete_id", nullable = false)
    var athleteId: UUID,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    var kind: MeasurementKind,

    @Column(nullable = false, precision = 5, scale = 1)
    var value: BigDecimal,

    @Column(name = "measured_on", nullable = false)
    var measuredOn: LocalDate,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    var source: MeasurementSource,

    @Column(name = "created_by")
    var createdBy: UUID? = null,

) : BaseEntity()
