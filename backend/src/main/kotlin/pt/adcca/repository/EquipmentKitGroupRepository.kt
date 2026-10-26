package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.EquipmentKitGroup

interface EquipmentKitGroupRepository : JpaRepository<EquipmentKitGroup, String> {

    @Query("SELECT DISTINCT g FROM EquipmentKitGroup g LEFT JOIN FETCH g.items ORDER BY g.name")
    fun findAllWithItems(): List<EquipmentKitGroup>

    @Query("SELECT DISTINCT g FROM EquipmentKitGroup g LEFT JOIN FETCH g.items WHERE g.name IN :names")
    fun findAllWithItemsByName(names: Collection<String>): List<EquipmentKitGroup>

    /** Renames the kit; its items and the activities selling it follow through ON UPDATE CASCADE. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = "UPDATE equipment_kit_groups SET name = :newName WHERE name = :oldName", nativeQuery = true)
    fun rename(oldName: String, newName: String): Int
}
