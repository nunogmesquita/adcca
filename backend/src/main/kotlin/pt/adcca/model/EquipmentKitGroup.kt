package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.JoinTable
import jakarta.persistence.ManyToMany
import jakarta.persistence.Table
import java.math.BigDecimal

/** A kit bought as a whole at [price]; its [items] can also belong to other kits. */
@Entity
@Table(name = "equipment_kit_groups")
class EquipmentKitGroup(

    @Id
    @Column(length = 100)
    var name: String,

    @Column(nullable = false, precision = 10, scale = 2)
    var price: BigDecimal,

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
        name = "equipment_kit_items",
        joinColumns = [JoinColumn(name = "kit_name")],
        inverseJoinColumns = [JoinColumn(name = "item_id")],
    )
    var items: MutableSet<EquipmentItem> = mutableSetOf(),
)
