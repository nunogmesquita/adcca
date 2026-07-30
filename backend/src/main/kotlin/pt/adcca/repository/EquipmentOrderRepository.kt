package pt.adcca.repository

import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.EquipmentOrder
import java.util.Optional
import java.util.UUID

interface EquipmentOrderRepository : JpaRepository<EquipmentOrder, UUID> {

    @EntityGraph(attributePaths = ["athlete", "parent"])
    fun findByAthleteId(athleteId: UUID): List<EquipmentOrder>

    @EntityGraph(attributePaths = ["athlete", "parent"])
    fun findByParentId(parentId: UUID): List<EquipmentOrder>

    @EntityGraph(attributePaths = ["athlete", "parent"])
    fun findByParentIdAndBillingMonth(parentId: UUID, billingMonth: String): List<EquipmentOrder>

    @EntityGraph(attributePaths = ["athlete", "parent"])
    fun findAllByOrderByCreatedAtDesc(): List<EquipmentOrder>

    @EntityGraph(attributePaths = ["athlete", "parent"])
    override fun findById(id: UUID): Optional<EquipmentOrder>
}
