package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.EquipmentOrder
import java.util.UUID

interface EquipmentOrderRepository : JpaRepository<EquipmentOrder, UUID> {
    fun findByAthleteId(athleteId: UUID): List<EquipmentOrder>
    fun findByParentId(parentId: UUID): List<EquipmentOrder>
    fun findByParentIdAndBillingMonth(parentId: UUID, billingMonth: String): List<EquipmentOrder>
}
