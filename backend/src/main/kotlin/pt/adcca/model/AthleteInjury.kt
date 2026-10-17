package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import java.time.LocalDate
import java.util.UUID

/** An injury of an athlete. While it is open (no end date) the athlete is unavailable. */
@Entity
@Table(name = "athlete_injuries")
class AthleteInjury(

    @Column(name = "athlete_id", nullable = false)
    var athleteId: UUID,

    @Column(name = "started_on", nullable = false)
    var startedOn: LocalDate,

    @Column(name = "ended_on")
    var endedOn: LocalDate? = null,

    @Column(length = 500)
    var description: String? = null,

    @Column(name = "expected_return")
    var expectedReturn: LocalDate? = null,

    @Column(columnDefinition = "text")
    var notes: String? = null,

    @Column(name = "created_by")
    var createdBy: UUID? = null,

    @Column(name = "updated_by")
    var updatedBy: UUID? = null,

) : BaseEntity() {

    val open: Boolean get() = endedOn == null
}
