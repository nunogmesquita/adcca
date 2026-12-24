package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.EquipmentItem

interface EquipmentItemRepository : JpaRepository<EquipmentItem, UUID> {
    fun findBySportAndLevel(sport: String, level: String): List<EquipmentItem>
    fun findAllByOrderBySortOrderAsc(): List<EquipmentItem>

    /** Every item on sale: whatever the kits hold, any athlete can buy one on its own. */
    fun findByActiveTrueOrderBySortOrderAsc(): List<EquipmentItem>

    /** The articles the public Loja shows. */
    fun findByInShopTrueAndActiveTrueOrderBySortOrderAsc(): List<EquipmentItem>
}
