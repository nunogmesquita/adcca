package pt.adcca.repository

import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.JpaSpecificationExecutor
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.FinancialEntry
import pt.adcca.model.enums.FinancialCategoryType

interface FinancialEntryRepository : JpaRepository<FinancialEntry, UUID>, JpaSpecificationExecutor<FinancialEntry> {

    fun existsByCategoryId(categoryId: UUID): Boolean

    fun findByIsRecurringTrueAndParentEntryIsNull(): List<FinancialEntry>

    fun findByCoachIdOrderByDateDesc(coachId: UUID): List<FinancialEntry>

    fun findByCoachIdAndIsRecurringTrueAndParentEntryIsNull(coachId: UUID): FinancialEntry?

    fun existsByParentEntryIdAndDateBetween(
        parentEntryId: UUID,
        dateFrom: LocalDate,
        dateTo: LocalDate,
    ): Boolean

    /** Future copies of a template go with it, except the ones that already hold an invoice file. */
    @Modifying
    @Query(
        """
        DELETE FROM FinancialEntry e
        WHERE e.parentEntry.id = :parentEntryId AND e.date > :afterDate
        AND NOT EXISTS (
            SELECT d.id FROM Document d
            WHERE d.entityId = e.id AND d.entityType = pt.adcca.model.enums.EntityType.FINANCIAL_ENTRY
        )
        """,
    )
    fun deleteByParentEntryIdAndDateAfter(parentEntryId: UUID, afterDate: LocalDate)

    @Query(
        """
        SELECT COALESCE(SUM(e.amount), 0)
        FROM FinancialEntry e
        WHERE e.category.type = :type
        AND e.date BETWEEN :dateFrom AND :dateTo
        """,
    )
    fun sumAmountByTypeAndDateBetween(
        type: FinancialCategoryType,
        dateFrom: LocalDate,
        dateTo: LocalDate,
    ): BigDecimal

    @Query(
        """
        SELECT e.category.name, SUM(e.amount)
        FROM FinancialEntry e
        WHERE e.category.type = :type
        AND e.date BETWEEN :dateFrom AND :dateTo
        GROUP BY e.category.name
        ORDER BY SUM(e.amount) DESC
        """,
    )
    fun sumAmountByCategoryAndDateBetween(
        type: FinancialCategoryType,
        dateFrom: LocalDate,
        dateTo: LocalDate,
    ): List<Array<Any>>

    @Query(
        """
        SELECT FUNCTION('TO_CHAR', e.date, 'YYYY-MM'), e.category.type, SUM(e.amount)
        FROM FinancialEntry e
        WHERE e.date BETWEEN :dateFrom AND :dateTo
        GROUP BY FUNCTION('TO_CHAR', e.date, 'YYYY-MM'), e.category.type
        ORDER BY FUNCTION('TO_CHAR', e.date, 'YYYY-MM')
        """,
    )
    fun sumAmountPerMonthAndType(dateFrom: LocalDate, dateTo: LocalDate): List<Array<Any>>
}
