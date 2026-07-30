package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.InvoiceLineItem
import java.util.UUID

interface InvoiceLineItemRepository : JpaRepository<InvoiceLineItem, UUID> {
    fun findByInvoiceId(invoiceId: UUID): List<InvoiceLineItem>
    fun findByEnrollmentId(enrollmentId: UUID): List<InvoiceLineItem>
    fun findByEquipmentOrderId(equipmentOrderId: UUID): List<InvoiceLineItem>

    @Query(
        """
        SELECT li.enrollment.activity.sport, SUM(li.amount)
        FROM InvoiceLineItem li
        WHERE li.type = 'MONTHLY_FEE' AND li.enrollment IS NOT NULL
          AND li.invoice.status = 'PAID'
        GROUP BY li.enrollment.activity.sport
        """,
    )
    fun getRevenuePerSport(): List<Array<Any>>
}
