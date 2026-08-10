package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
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

) : BaseEntity()
