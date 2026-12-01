package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.CampRefund

interface CampRefundRepository : JpaRepository<CampRefund, UUID> {
    fun findByFeriasEnrollmentId(enrollmentId: UUID): List<CampRefund>
    fun findByRefundedAtIsNullOrderByCreatedAtAsc(): List<CampRefund>

    /** Per Férias booking: [id, sum] of the refunds for a cheaper booking, made or not. */
    @Query(
        """
        SELECT r.feriasEnrollment.id, SUM(r.amount) FROM CampRefund r
        WHERE r.feriasEnrollment IS NOT NULL AND r.source = pt.adcca.model.CampRefundSource.REDUCTION
        GROUP BY r.feriasEnrollment.id
        """,
    )
    fun feriasReductionsByBooking(): List<Array<Any>>
}
