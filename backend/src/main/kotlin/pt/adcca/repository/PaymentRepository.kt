package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.Payment
import pt.adcca.model.PaymentStatus
import java.util.UUID

interface PaymentRepository : JpaRepository<Payment, UUID> {
    fun findByEnrollmentId(enrollmentId: UUID): List<Payment>
    fun findByStatus(status: PaymentStatus): List<Payment>
}
