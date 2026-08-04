package pt.adcca.model

import jakarta.persistence.CascadeType
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.OneToMany
import jakarta.persistence.Table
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

    @Column(name = "is_open", nullable = false)
    var isOpen: Boolean = true,

    @OneToMany(mappedBy = "edition", cascade = [CascadeType.ALL], orphanRemoval = true)
    var priceTiers: MutableList<FeriasDesportivasPriceTier> = mutableListOf(),

) : BaseEntity()

enum class FeriasDesportivasType {
    SEPTEMBER, CHRISTMAS, EASTER, SUMMER
}
