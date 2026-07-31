package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.EquipmentKitGroup

interface EquipmentKitGroupRepository : JpaRepository<EquipmentKitGroup, String>
