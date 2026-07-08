package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.OneToMany
import jakarta.persistence.Table

@Entity
@Table(name = "activities")
class Activity(

    @Column(nullable = false)
    var sport: String,

    @Column(nullable = false)
    var level: String,

    @Column(nullable = false)
    var season: String,

    @Column(nullable = false)
    var days: String,

    @Column(nullable = false)
    var schedule: String,

    @Column
    var coach: String? = null,

    @Column(nullable = false)
    var price: String,

    @Column(nullable = false)
    var location: String,

    @OneToMany(mappedBy = "activity")
    var enrollments: MutableList<Enrollment> = mutableListOf()

) : BaseEntity()
