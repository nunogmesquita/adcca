package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.EquipmentItem

interface EquipmentItemRepository : JpaRepository<EquipmentItem, UUID> {
    fun findBySportAndLevel(sport: String, level: String): List<EquipmentItem>
    fun findAllByOrderBySortOrderAsc(): List<EquipmentItem>

    /** Active items that belong to no kit: the ones sold on their own. */
    @Query(
        """
        SELECT i FROM EquipmentItem i
        WHERE i.active = true
          AND i.id NOT IN (SELECT k.id FROM EquipmentKitGroup g JOIN g.items k)
        ORDER BY i.sortOrder ASC
        """,
    )
    fun findActiveOutsideKits(): List<EquipmentItem>
}
