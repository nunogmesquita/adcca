package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Table
import jakarta.persistence.Version
import java.math.BigDecimal
import java.time.LocalDate

@Entity
@Table(name = "colonias_editions")
class ColoniasEdition(

    @Column(nullable = false)
    var name: String,

    @Column(name = "start_date", nullable = false)
    var startDate: LocalDate,

    @Column(name = "end_date", nullable = false)
    var endDate: LocalDate,

    @Column(nullable = false, length = 20)
    var season: String,

    @Column(nullable = false, precision = 10, scale = 2)
    var price: BigDecimal,

    @Column(name = "max_capacity")
    var maxCapacity: Int? = null,

    @Column(name = "waitlist_enabled", nullable = false)
    var waitlistEnabled: Boolean = false,

    @Column(columnDefinition = "TEXT")
    var observations: String? = null,

    @Column(name = "is_open", nullable = false)
    var isOpen: Boolean = true,

) : BaseEntity() {
    @Version
    @Column(nullable = false)
    var version: Long = 0
}
