package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.OneToMany
import jakarta.persistence.Table
import jakarta.persistence.Version
import java.math.BigDecimal
import java.time.LocalDate
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

@Entity
@Table(name = "activities")
@Suppress("LongParameterList")
class Activity(

    @Column(nullable = false, length = 50)
    var sport: String,

    @Column(nullable = false)
    var level: String,

    @Column(nullable = false)
    var season: String,

    /** Training schedule: array of {weekday, startTime, endTime} stored as JSONB */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "schedule", columnDefinition = "jsonb", nullable = false)
    var schedule: List<ScheduleSlot> = emptyList(),

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "coach_id")
    var coach: Coach? = null,

    /** The equipment kit this activity's athletes buy; null when it has none. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "kit_name")
    var kit: EquipmentKitGroup? = null,

    @Column(nullable = false, precision = 10, scale = 2)
    var price: BigDecimal,

    @Column(nullable = false, length = 50)
    var location: String,

    @Column(nullable = false, length = 20)
    var program: String = "Regular",

    /** Birth years eligible for this activity */
    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "birth_years", columnDefinition = "integer[]", nullable = false)
    var birthYears: List<Int> = emptyList(),

    /** School years eligible for this activity */
    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "school_years", columnDefinition = "varchar[]", nullable = false)
    var schoolYears: List<String> = emptyList(),

    @Column(name = "start_date")
    var startDate: LocalDate? = null,

    @Column
    var note: String? = null,

    /** Insurance fee per athlete for this activity (optional) */
    @Column(name = "insurance_fee", precision = 10, scale = 2)
    var insuranceFee: BigDecimal? = null,

    /** Annual enrollment fee per athlete for this activity (optional) */
    @Column(name = "annual_enrollment_fee", precision = 10, scale = 2)
    var annualEnrollmentFee: BigDecimal? = null,

    /** WhatsApp group invite link for this activity (optional) */
    @Column(name = "whatsapp_group_link", length = 500)
    var whatsappGroupLink: String? = null,

    /** Google Calendar link parents can subscribe to for this activity (optional) */
    @Column(name = "google_calendar_link", length = 500)
    var googleCalendarLink: String? = null,

    /** Maximum number of confirmed athletes for this activity (optional; null means unlimited) */
    @Column(name = "max_athletes")
    var maxAthletes: Int? = null,

    /** When capacity is reached, allow enrollment onto a waiting list instead of blocking */
    @Column(name = "waitlist_enabled", nullable = false)
    var waitlistEnabled: Boolean = false,

    @OneToMany(mappedBy = "activity")
    var enrollments: MutableList<Enrollment> = mutableListOf(),

) : BaseEntity() {
    @Version
    @Column(nullable = false)
    var version: Long = 0
}
