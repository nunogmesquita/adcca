package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.OneToMany
import jakarta.persistence.Table
import pt.adcca.controller.ActivityResponse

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

    @Column(nullable = false)
    var type: String = "main",

    @Column(name = "birth_years", nullable = false)
    var birthYears: String = "",

    @Column(name = "school_years", nullable = false)
    var schoolYears: String = "",

    @Column(name = "start_date")
    var startDate: String? = null,

    @Column
    var note: String? = null,

    @OneToMany(mappedBy = "activity")
    var enrollments: MutableList<Enrollment> = mutableListOf()

) : BaseEntity()

fun Activity.toResponse() = ActivityResponse(
    id = id.toString(),
    sport = sport,
    level = level,
    season = season,
    days = days,
    schedule = schedule.split("|").map { it.trim() },
    coach = coach,
    price = price,
    location = location,
    type = type,
    birthYears = birthYears.split(",").mapNotNull { it.trim().toIntOrNull() },
    schoolYears = schoolYears.split(",").map { it.trim() },
    startDate = startDate,
    note = note,
)
