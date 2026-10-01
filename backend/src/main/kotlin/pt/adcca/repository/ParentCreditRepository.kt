package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.ParentCredit
import java.math.BigDecimal
import java.util.UUID

interface ParentCreditRepository : JpaRepository<ParentCredit, UUID> {
    fun findByParentId(parentId: UUID): List<ParentCredit>
    fun findByParentIdAndRemainingGreaterThan(parentId: UUID, remaining: BigDecimal): List<ParentCredit>

    /** Credits whose consumed balance was applied to the given invoice (used to restore on cancel). */
    fun findByAppliedInvoiceId(invoiceId: UUID): List<ParentCredit>

    @Query(
        """
        SELECT COALESCE(SUM(c.remaining), 0)
        FROM ParentCredit c
        WHERE c.parent.id = :parentId AND c.remaining > 0
        """,
    )
    fun getAvailableBalance(parentId: UUID): BigDecimal

    /** Total remaining credit across all parents (dashboard aggregate). */
    @Query("SELECT COALESCE(SUM(c.remaining), 0) FROM ParentCredit c WHERE c.remaining > 0")
    fun getTotalOutstandingBalance(): BigDecimal
}
