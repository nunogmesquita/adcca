package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.PrePersist
import jakarta.persistence.PreUpdate
import jakarta.persistence.Table
import jakarta.persistence.UniqueConstraint
import pt.adcca.model.enums.ClinicalStatus
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

@Entity
@Table(
    name = "athlete_clinical_status",
    uniqueConstraints = [UniqueConstraint(columnNames = ["team_id", "athlete_id"])],
)
class AthleteClinicalStatus(

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(updatable = false, nullable = false)
    var id: UUID? = null,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "team_id", nullable = false)
    var team: Team,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "athlete_id", nullable = false)
    var athlete: Athlete,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var status: ClinicalStatus = ClinicalStatus.AVAILABLE,

    @Column(name = "injury_description", length = 500)
    var injuryDescription: String? = null,

    @Column(name = "expected_return")
    var expectedReturn: LocalDate? = null,

    @Column(columnDefinition = "TEXT")
    var notes: String? = null,

    @Column(name = "updated_at", nullable = false)
    var updatedAt: Instant? = null,
) {
    @PrePersist
    fun prePersist() {
        updatedAt = Instant.now()
    }

    @PreUpdate
    fun preUpdate() {
        updatedAt = Instant.now()
    }
}
