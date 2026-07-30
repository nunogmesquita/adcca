package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table
import java.math.BigDecimal
import java.util.UUID

@Entity
@Table(name = "ferias_desportivas_price_tiers")
class FeriasDesportivasPriceTier(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "edition_id", nullable = false)
    var edition: FeriasDesportivasEdition,

    @Column(nullable = false, length = 100)
    var label: String,

    @Column(name = "price_athlete", nullable = false, precision = 10, scale = 2)
    var priceAthlete: BigDecimal,

    @Column(name = "price_non_athlete", nullable = false, precision = 10, scale = 2)
    var priceNonAthlete: BigDecimal,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var unit: PriceTierUnit,
) {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(updatable = false, nullable = false)
    var id: UUID? = null
}

enum class PriceTierUnit {
    DAY, WEEK
}
