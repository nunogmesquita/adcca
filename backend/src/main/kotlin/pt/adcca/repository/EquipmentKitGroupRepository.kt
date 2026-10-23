package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.EquipmentKitGroup

interface EquipmentKitGroupRepository : JpaRepository<EquipmentKitGroup, String> {

    @Query("SELECT DISTINCT g FROM EquipmentKitGroup g LEFT JOIN FETCH g.items ORDER BY g.name")
    fun findAllWithItems(): List<EquipmentKitGroup>

    @Query("SELECT DISTINCT g FROM EquipmentKitGroup g LEFT JOIN FETCH g.items WHERE g.name IN :names")
    fun findAllWithItemsByName(names: Collection<String>): List<EquipmentKitGroup>
}
