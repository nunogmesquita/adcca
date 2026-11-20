package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table

/**
 * A second guardian of [athlete], added by an admin, who may follow and edit the child in the
 * parent portal and pay its invoices. The main guardian stays [Athlete.parent]: invoices, emails,
 * enrolments and discounts never go to a co-guardian.
 */
@Entity
@Table(name = "athlete_co_guardians")
class AthleteCoGuardian(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "athlete_id", nullable = false)
    var athlete: Athlete,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id", nullable = false)
    var parent: Parent,

    @Column(name = "created_by")
    var createdBy: String? = null,

) : BaseEntity()
