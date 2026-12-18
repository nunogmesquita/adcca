package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import java.util.UUID
import pt.adcca.model.enums.EmdStatus

/** The season's exame médico-desportivo: only whether it is done and signed. */
@Entity
@Table(name = "athlete_emd")
class AthleteEmd(

    @Column(name = "athlete_id", nullable = false)
    var athleteId: UUID,

    @Column(nullable = false, length = 20)
    var season: String,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    var status: EmdStatus,

    @Column(name = "updated_by")
    var updatedBy: UUID? = null,

) : BaseEntity()
