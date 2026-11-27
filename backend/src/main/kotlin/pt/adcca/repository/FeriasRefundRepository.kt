package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.FeriasRefund

interface FeriasRefundRepository : JpaRepository<FeriasRefund, UUID> {
    fun findByEnrollmentId(enrollmentId: UUID): List<FeriasRefund>
    fun findByRefundedAtIsNullOrderByCreatedAtAsc(): List<FeriasRefund>
    fun findByEnrollmentParentId(parentId: UUID): List<FeriasRefund>
}
