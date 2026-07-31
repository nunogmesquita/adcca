package pt.adcca.repository

import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.EquipmentOrder
import java.util.Optional
import java.util.UUID

interface EquipmentOrderRepository : JpaRepository<EquipmentOrder, UUID> {

    @EntityGraph(attributePaths = ["athlete", "parent", "coach"])
    fun findByAthleteId(athleteId: UUID): List<EquipmentOrder>

    @EntityGraph(attributePaths = ["athlete", "parent", "coach"])
    fun findByParentId(parentId: UUID): List<EquipmentOrder>

    @EntityGraph(attributePaths = ["athlete", "parent", "coach"])
    fun findByCoachId(coachId: UUID): List<EquipmentOrder>

    @EntityGraph(attributePaths = ["athlete", "parent", "coach"])
    fun findByParentIdAndBillingMonth(parentId: UUID, billingMonth: String): List<EquipmentOrder>

    @EntityGraph(attributePaths = ["athlete", "parent", "coach"])
    fun findAllByOrderByCreatedAtDesc(): List<EquipmentOrder>

    @EntityGraph(attributePaths = ["athlete", "parent", "coach"])
    override fun findById(id: UUID): Optional<EquipmentOrder>

    @EntityGraph(attributePaths = ["athlete", "parent", "coach"])
    override fun findAllById(ids: Iterable<UUID>): List<EquipmentOrder>
}
