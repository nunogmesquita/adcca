package pt.adcca.model

import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table

/**
 * An athlete who is a coach's son or daughter, recorded by an admin. For reference only: the
 * coach-child discount has its own rule, and the coach need not be the athlete's guardian.
 */
@Entity
@Table(name = "coach_children")
class CoachChild(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "coach_id", nullable = false)
    var coach: Coach,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "athlete_id", nullable = false)
    var athlete: Athlete,

) : BaseEntity()
