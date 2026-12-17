package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import java.util.UUID
import pt.adcca.model.enums.Modelo2Status

/** The season's Modelo 2, the Futsal federation's registration form: handed in or not. */
@Entity
@Table(name = "athlete_modelo2")
class AthleteModelo2(

    @Column(name = "athlete_id", nullable = false)
    var athleteId: UUID,

    @Column(nullable = false, length = 20)
    var season: String,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    var status: Modelo2Status,

    @Column(name = "updated_by")
    var updatedBy: UUID? = null,

) : BaseEntity()
