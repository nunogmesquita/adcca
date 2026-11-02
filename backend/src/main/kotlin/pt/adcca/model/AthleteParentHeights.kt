package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import java.math.BigDecimal
import java.util.UUID

/** The parents' heights, kept once and only with the guardian's own answer. */
@Entity
@Table(name = "athlete_parent_heights")
class AthleteParentHeights(

    @Column(name = "athlete_id", nullable = false, unique = true)
    var athleteId: UUID,

    @Column(name = "father_height", precision = 4, scale = 1)
    var fatherHeight: BigDecimal? = null,

    @Column(name = "mother_height", precision = 4, scale = 1)
    var motherHeight: BigDecimal? = null,

    @Column(name = "updated_by")
    var updatedBy: UUID? = null,

) : BaseEntity()
