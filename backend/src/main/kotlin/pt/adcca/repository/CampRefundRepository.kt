package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.CampRefund

interface CampRefundRepository : JpaRepository<CampRefund, UUID> {
    fun findByFeriasEnrollmentId(enrollmentId: UUID): List<CampRefund>
    fun findByRefundedAtIsNullOrderByCreatedAtAsc(): List<CampRefund>
}
