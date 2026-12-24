package pt.adcca.repository

import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
import jakarta.persistence.LockModeType
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Lock
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus

@Suppress("TooManyFunctions")
interface InvoiceRepository : JpaRepository<Invoice, UUID> {
    fun findByParentId(parentId: UUID): List<Invoice>

    /**
     * Loads the invoice holding a row lock until the transaction ends. Payment callbacks use it so
     * two callbacks for the same invoice (e.g. its Multibanco reference and its MB WAY link both
     * paid) are processed one after the other.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from Invoice i where i.id = :id")
    fun findByIdForUpdate(@Param("id") id: UUID): Invoice?

    fun findByPaymentToken(paymentToken: String): Invoice?

    /** Only the id, so the row can then be locked and read fresh with [findByIdForUpdate]. */
    @Query("select i.id from Invoice i where i.paymentToken = :token")
    fun findIdByPaymentToken(@Param("token") token: String): UUID?

    /**
     * The parent's live regular (batch) invoice for the month; off-cycle catch-up invoices are
     * separate, and a cancelled one has been replaced (or may be).
     */
    @Query(
        """
        select i from Invoice i
        where i.parent.id = :parentId and i.referenceMonth = :referenceMonth
          and i.offCycle = false and i.status <> pt.adcca.model.InvoiceStatus.CANCELLED
        """,
    )
    fun findLiveRegular(@Param("parentId") parentId: UUID, @Param("referenceMonth") referenceMonth: String): Invoice?

    /**
     * Club catch-up invoices (off-cycle, athlete fees only) still in DRAFT, made before [before]:
     * their delivery failed, so the parent has no payment data. Camp invoices (Férias, Colónias)
     * are left out: those are sent again from the bell, by hand.
     */
    @Query(
        """
        select i from Invoice i
        where i.offCycle = true and i.status = pt.adcca.model.InvoiceStatus.DRAFT and i.createdAt < :before
          and not exists (
            select li from InvoiceLineItem li
            where li.invoice = i
              and (li.feriasDesportivasEnrollment is not null or li.coloniasEnrollment is not null)
          )
        """,
    )
    fun findUnsentClubCatchUps(@Param("before") before: java.time.Instant): List<Invoice>

    fun findByStatus(status: InvoiceStatus): List<Invoice>
    fun findByStatusAndDueDateBefore(status: InvoiceStatus, date: LocalDate): List<Invoice>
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
        SELECT COALESCE(SUM(i.creditApplied), 0)
        FROM Invoice i
        WHERE i.status = 'PAID'
        AND i.referenceMonth >= :monthFrom
        AND i.referenceMonth <= :monthTo
        """,
    )
    fun getTotalCreditAppliedBetween(monthFrom: String, monthTo: String): BigDecimal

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
