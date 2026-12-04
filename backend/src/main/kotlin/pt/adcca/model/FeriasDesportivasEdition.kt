package pt.adcca.model

import jakarta.persistence.CascadeType
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.OneToMany
import jakarta.persistence.Table
import jakarta.persistence.Version
import java.math.BigDecimal
import java.time.LocalDate

@Entity
@Table(name = "ferias_desportivas_editions")
class FeriasDesportivasEdition(

    @Column(nullable = false)
    var name: String,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var type: FeriasDesportivasType,

    @Column(name = "start_date", nullable = false)
    var startDate: LocalDate,

    @Column(name = "end_date", nullable = false)
    var endDate: LocalDate,

    @Column(nullable = false, length = 20)
    var season: String,

    @Column(columnDefinition = "TEXT")
    var observations: String? = null,

    @Column(name = "max_capacity")
    var maxCapacity: Int? = null,

    @Column(name = "waitlist_enabled", nullable = false)
    var waitlistEnabled: Boolean = false,

    @Column(name = "is_open", nullable = false)
    var isOpen: Boolean = true,

    /** Closed by the system because every day was full, not by an admin: it reopens when a place frees. */
    @Column(name = "closed_when_full", nullable = false)
    var closedWhenFull: Boolean = false,

    @Column(name = "price_per_day_athlete", precision = 10, scale = 2)
    var pricePerDayAthlete: BigDecimal? = null,

    @Column(name = "price_per_day_non_athlete", precision = 10, scale = 2)
    var pricePerDayNonAthlete: BigDecimal? = null,

    @Column(name = "price_per_week_athlete", precision = 10, scale = 2)
    var pricePerWeekAthlete: BigDecimal? = null,

    @Column(name = "price_per_week_non_athlete", precision = 10, scale = 2)
    var pricePerWeekNonAthlete: BigDecimal? = null,

    /** Fixed price for booking every day of the edition; replaces the day and week prices. */
    @Column(name = "price_per_edition_athlete", precision = 10, scale = 2)
    var pricePerEditionAthlete: BigDecimal? = null,

    @Column(name = "price_per_edition_non_athlete", precision = 10, scale = 2)
    var pricePerEditionNonAthlete: BigDecimal? = null,

    /** Percentage off for brothers and sisters booked in this edition; null when there is none. */
    @Column(name = "sibling_discount_percent", precision = 5, scale = 2)
    var siblingDiscountPercent: BigDecimal? = null,

    /** Percentage off for children of educators of the Colégio; null when there is none. */
    @Column(name = "educator_discount_percent", precision = 5, scale = 2)
    var educatorDiscountPercent: BigDecimal? = null,

    @OneToMany(mappedBy = "edition", cascade = [CascadeType.ALL], orphanRemoval = true)
    var dailyPrograms: MutableList<FeriasDesportivasDailyProgram> = mutableListOf(),

) : BaseEntity() {
    @Version
    @Column(nullable = false)
    var version: Long = 0
}

enum class FeriasDesportivasType {
    SEPTEMBER, CHRISTMAS, EASTER, SUMMER
}
