package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import java.time.LocalDate
import java.util.UUID

/** One step on the way back: the record of who moved the player, and when. */
@Entity
@Table(name = "injury_stage_changes")
class InjuryStageChange(

    @Column(name = "injury_id", nullable = false)
    var injuryId: UUID,

    @Column(nullable = false)
    var stage: Int,

    @Column(name = "changed_on", nullable = false)
    var changedOn: LocalDate,

    @Column(name = "changed_by")
    var changedBy: UUID? = null,

) : BaseEntity()
