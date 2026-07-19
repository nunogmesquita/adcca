package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.OneToMany
import jakarta.persistence.Table
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes
import pt.adcca.model.enums.Location
import pt.adcca.model.enums.Program
import java.math.BigDecimal
import java.time.LocalDate

@Entity
@Table(name = "activities")
class Activity(

    @Column(nullable = false, length = 50)
    var sport: String,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "level_id", nullable = false)
    var level: Level,

    @Column(nullable = false)
    var season: String,

    /** Training schedule: array of {weekday, startTime, endTime} stored as JSONB */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "schedule", columnDefinition = "jsonb", nullable = false)
    var schedule: List<ScheduleSlot> = emptyList(),

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "coach_id")
    var coach: Coach? = null,

    @Column(nullable = false, precision = 10, scale = 2)
    var price: BigDecimal,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    var location: Location,

    /**
     * Program this activity belongs to:
     * - REGULAR: standard weekly activities
     * - HOOPI: Wednesday afternoon development program
     */
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    var program: Program = Program.REGULAR,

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

    @OneToMany(mappedBy = "activity")
    var enrollments: MutableList<Enrollment> = mutableListOf(),

) : BaseEntity()
