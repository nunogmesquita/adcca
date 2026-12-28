package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import java.util.UUID

/** A library exercise a coach starred, to find it first. Each coach has their own. */
@Entity
@Table(name = "exercise_favourites")
class ExerciseFavourite(

    @Column(name = "coach_id", nullable = false)
    var coachId: UUID,

    @Column(name = "exercise_id", nullable = false)
    var exerciseId: UUID,

) : BaseEntity()
