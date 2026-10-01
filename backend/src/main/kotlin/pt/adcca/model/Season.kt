package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.JoinTable
import jakarta.persistence.ManyToMany
import jakarta.persistence.Table

@Entity
@Table(name = "seasons")
class Season(

    @Column(nullable = false, unique = true, length = 20)
    var name: String,

    @Column(name = "is_active", nullable = false)
    var isActive: Boolean = false,

    /** Google Calendar ID for the season-level shared calendar */
    @Column(name = "google_calendar_id", length = 255)
    var googleCalendarId: String? = null,

    /**
     * Coaches deliberately assigned to this season. Coaches are global entities and do NOT
     * auto-transition between seasons; an admin assigns them per season. Organizational only.
     */
    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
        name = "season_coaches",
        joinColumns = [JoinColumn(name = "season_id")],
        inverseJoinColumns = [JoinColumn(name = "coach_id")],
    )
    var coaches: MutableSet<Coach> = mutableSetOf(),

) : BaseEntity()
