package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.EquipmentItem

interface EquipmentItemRepository : JpaRepository<EquipmentItem, UUID> {
    fun findBySportAndLevel(sport: String, level: String): List<EquipmentItem>
    fun findByKitGroup(kitGroup: String): List<EquipmentItem>
    fun findAllByOrderBySortOrderAsc(): List<EquipmentItem>

    // Active-filtered queries for public-facing endpoints
    fun findByActiveTrueAndSportInAndIsKitItemTrueOrderBySortOrderAsc(sports: Collection<String>): List<EquipmentItem>
    fun findByActiveTrueAndIsKitItemFalseOrderBySortOrderAsc(): List<EquipmentItem>
}
