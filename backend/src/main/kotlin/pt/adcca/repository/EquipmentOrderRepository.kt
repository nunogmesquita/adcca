package pt.adcca.repository

import java.util.Optional
import java.util.UUID
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.EquipmentOrder

interface EquipmentOrderRepository : JpaRepository<EquipmentOrder, UUID> {

    @EntityGraph(attributePaths = ["athlete", "parent", "coach"])
    fun findByAthleteId(athleteId: UUID): List<EquipmentOrder>

    @EntityGraph(attributePaths = ["athlete", "parent", "coach"])
    fun findByParentId(parentId: UUID): List<EquipmentOrder>

    @EntityGraph(attributePaths = ["athlete", "parent", "coach"])
    fun findByCoachId(coachId: UUID): List<EquipmentOrder>

    /** Orders still to bill: valid, not on a bill, and due in or before [billingMonth] (yyyy-MM). */
    @EntityGraph(attributePaths = ["athlete", "parent", "coach"])
    @Query(
        """
        SELECT o FROM EquipmentOrder o
        WHERE o.parent.id = :parentId
        AND o.status <> pt.adcca.model.EquipmentOrderStatus.CANCELLED
        AND o.paymentStatus = pt.adcca.model.PaymentStatus.NOT_INVOICED
        AND o.billingMonth <= :billingMonth
        """,
    )
    fun findBillable(parentId: UUID, billingMonth: String): List<EquipmentOrder>

    @EntityGraph(attributePaths = ["athlete", "parent", "coach"])
    fun findAllByOrderByCreatedAtDesc(): List<EquipmentOrder>

    @EntityGraph(attributePaths = ["athlete", "parent", "coach"])
    override fun findById(id: UUID): Optional<EquipmentOrder>

    @EntityGraph(attributePaths = ["athlete", "parent", "coach"])
    override fun findAllById(ids: Iterable<UUID>): List<EquipmentOrder>
}
