package pt.adcca.repository

import java.math.BigDecimal
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus

@Suppress("TooManyFunctions")
interface InvoiceRepository : JpaRepository<Invoice, UUID> {
    fun findByParentId(parentId: UUID): List<Invoice>

    /** The parent's regular (batch) invoice for the month; off-cycle catch-up invoices are separate. */
    fun findByParentIdAndReferenceMonthAndOffCycleFalse(parentId: UUID, referenceMonth: String): Invoice?

    fun findByStatus(status: InvoiceStatus): List<Invoice>
    fun findByStatusIn(statuses: Collection<InvoiceStatus>): List<Invoice>
    fun findByReferenceMonth(referenceMonth: String): List<Invoice>
    fun findByStatusAndReferenceMonth(status: InvoiceStatus, referenceMonth: String): List<Invoice>

    @Query("SELECT COUNT(i) FROM Invoice i WHERE i.status = :status")
    fun countByStatus(status: InvoiceStatus): Long

    @Query(
        """
        SELECT i.referenceMonth, SUM(i.netAmount)
        FROM Invoice i
        WHERE i.status = 'PAID'
        GROUP BY i.referenceMonth
        ORDER BY i.referenceMonth DESC
        """,
    )
    fun getRevenuePerMonth(): List<Array<Any>>

    @Query(
        """
        SELECT i.referenceMonth, SUM(i.netAmount)
        FROM Invoice i
        WHERE i.status = 'PAID'
        AND i.referenceMonth >= :monthFrom
        AND i.referenceMonth <= :monthTo
        GROUP BY i.referenceMonth
        ORDER BY i.referenceMonth
        """,
    )
    fun getRevenuePerMonthBetween(monthFrom: String, monthTo: String): List<Array<Any>>

    @Query(
        """
        SELECT COALESCE(SUM(i.netAmount), 0)
        FROM Invoice i
        WHERE i.status = 'PAID'
        AND i.referenceMonth >= :monthFrom
        AND i.referenceMonth <= :monthTo
        """,
    )
    fun getTotalRevenueBetween(monthFrom: String, monthTo: String): BigDecimal

    @Query(
        """
        SELECT i.parent.id, i.parent.name, SUM(i.netAmount)
        FROM Invoice i
        WHERE i.status IN ('SENT', 'OVERDUE')
        GROUP BY i.parent.id, i.parent.name
        ORDER BY SUM(i.netAmount) DESC
        """,
    )
    fun getDebtPerParent(): List<Array<Any>>

    @Query(
        """
        SELECT i FROM Invoice i
        WHERE i.status = 'PAID'
        AND i.referenceMonth >= :monthFrom
        AND i.referenceMonth <= :monthTo
        """,
    )
    fun findByStatusAndReferenceMonthRange(monthFrom: String, monthTo: String): List<Invoice>
}
