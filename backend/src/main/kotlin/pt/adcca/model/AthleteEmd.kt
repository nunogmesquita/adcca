package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import java.time.LocalDate
import java.util.UUID

/** The exame médico-desportivo: its expiry and the verdict, and nothing else. */
@Entity
@Table(name = "athlete_emd")
class AthleteEmd(

    @Column(name = "athlete_id", nullable = false, unique = true)
    var athleteId: UUID,

    @Column(name = "expires_on", nullable = false)
    var expiresOn: LocalDate,

    @Column(nullable = false)
    var fit: Boolean,

    @Column(name = "updated_by")
    var updatedBy: UUID? = null,

) : BaseEntity()
