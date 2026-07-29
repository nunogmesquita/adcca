package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.Table
import java.math.BigDecimal
import java.util.UUID

@Entity
@Table(name = "equipment_items")
class EquipmentItem(

    @Column(nullable = false)
    var name: String,

    @Column(nullable = false, length = 50)
    var category: String,

    @Column(length = 50)
    var sport: String? = null,

    @Column(length = 50)
    var level: String? = null,

    @Column(nullable = false, precision = 10, scale = 2)
    var price: BigDecimal,

    @Column(name = "is_kit_item", nullable = false)
    var isKitItem: Boolean = false,

    @Column(name = "kit_group", length = 100)
    var kitGroup: String? = null,

    @Column(name = "sort_order", nullable = false)
    var sortOrder: Int = 0,
) {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(updatable = false, nullable = false)
    var id: UUID? = null
}
