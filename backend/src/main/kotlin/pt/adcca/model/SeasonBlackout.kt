package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import java.time.LocalDate
import java.util.UUID
import pt.adcca.model.enums.BlackoutKind

/** One or more consecutive days without training. [teamId] is null when it applies to the whole club. */
@Entity
@Table(name = "season_blackouts")
class SeasonBlackout(

    @Column(nullable = false, length = 20)
    var season: String,

    @Column(name = "team_id")
    var teamId: UUID? = null,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 15)
    var kind: BlackoutKind,

    @Column(nullable = false, length = 100)
    var name: String,

    @Column(name = "start_date", nullable = false)
    var startDate: LocalDate,

    @Column(name = "end_date", nullable = false)
    var endDate: LocalDate,

) : BaseEntity() {
    fun covers(date: LocalDate) = !date.isBefore(startDate) && !date.isAfter(endDate)
}
