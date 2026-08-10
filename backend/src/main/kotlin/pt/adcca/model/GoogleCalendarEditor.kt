package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table

@Entity
@Table(name = "google_calendar_editors")
class GoogleCalendarEditor(

    @Column(nullable = false, unique = true, length = 255)
    var email: String,

) : BaseEntity()
