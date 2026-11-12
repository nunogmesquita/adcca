package pt.adcca.model

import jakarta.persistence.CollectionTable
import jakarta.persistence.Column
import jakarta.persistence.ElementCollection
import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.JoinTable
import jakarta.persistence.ManyToMany
import jakarta.persistence.MapKeyColumn
import jakarta.persistence.Table
import java.math.BigDecimal
import java.util.UUID
import org.hibernate.annotations.Fetch
import org.hibernate.annotations.FetchMode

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

    /** How many of an item the kit holds, for the items held more than once; any other counts once. */
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "equipment_kit_item_quantities", joinColumns = [JoinColumn(name = "kit_name")])
    @MapKeyColumn(name = "item_id")
    @Column(name = "quantity", nullable = false)
    @Fetch(FetchMode.SUBSELECT)
    var itemQuantities: MutableMap<UUID, Int> = mutableMapOf(),
) {
    /** How many of [item] one kit holds. */
    fun quantityOf(item: EquipmentItem): Int = itemQuantities[item.id] ?: 1

    /** What the active items cost bought one by one, each as many times as the kit holds it. */
    fun activeItemsTotal(): BigDecimal =
        items.filter { it.active }.fold(BigDecimal.ZERO) { sum, item ->
            sum + item.price.multiply(BigDecimal(quantityOf(item)))
        }
}
