package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table
import jakarta.persistence.UniqueConstraint
import java.time.LocalDate
import java.util.UUID

@Entity
@Table(
    name = "ferias_desportivas_daily_programs",
    uniqueConstraints = [UniqueConstraint(columnNames = ["edition_id", "date"])],
)
class FeriasDesportivasDailyProgram(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "edition_id", nullable = false)
    var edition: FeriasDesportivasEdition,

    @Column(nullable = false)
    var date: LocalDate,

    @Column(name = "program_name")
    var programName: String? = null,

    /** Closed by the club: not bookable, and not counted towards a full week or the full edition. */
    @Column(nullable = false)
    var closed: Boolean = false,
) {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(updatable = false, nullable = false)
    var id: UUID? = null
}
