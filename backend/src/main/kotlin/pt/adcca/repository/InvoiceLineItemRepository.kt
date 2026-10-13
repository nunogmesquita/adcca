package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.LineItemType

interface InvoiceLineItemRepository : JpaRepository<InvoiceLineItem, UUID> {
    fun findByInvoiceId(invoiceId: UUID): List<InvoiceLineItem>
    fun findByEnrollmentId(enrollmentId: UUID): List<InvoiceLineItem>
    fun findByEquipmentOrderId(equipmentOrderId: UUID): List<InvoiceLineItem>

    fun existsByColoniaEnrollmentId(coloniaEnrollmentId: UUID): Boolean

    fun existsByFeriasDesportivasEnrollmentId(feriasDesportivasEnrollmentId: UUID): Boolean

    /** Distinct invoices that carry at least one line item for the given enrollment. */
    @Query(
        """
        SELECT DISTINCT li.invoice FROM InvoiceLineItem li
        WHERE li.enrollment.id = :enrollmentId
        """,
    )
    fun findInvoicesForEnrollment(enrollmentId: UUID): List<pt.adcca.model.Invoice>

    /**
     * Whether a once-per-season charge (insurance / annual enrollment fee) of [type] was already
     * billed to [athleteId] for the given [sport] in [season]. Scoped by athlete+sport+season rather
     * than by enrollment id so a re-enrollment within the same season is not charged twice.
     */
    @Query(
        """
        SELECT COUNT(li) > 0
        FROM InvoiceLineItem li
        WHERE li.type = :type
          AND li.enrollment.athlete.id = :athleteId
          AND li.enrollment.activity.sport = :sport
          AND li.enrollment.activity.season = :season
        """,
    )
    fun existsSeasonCharge(
        athleteId: UUID,
        sport: String,
        season: String,
        type: LineItemType,
    ): Boolean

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

    /**
     * Revenue per sport for paid MONTHLY_FEE lines whose invoice falls within the given
     * [monthFrom]..[monthTo] (inclusive, `yyyy-MM`) reference-month window. Used by the rich
     * financial report so the sport breakdown respects the selected period/season.
     */
    @Query(
        """
        SELECT li.enrollment.activity.sport, SUM(li.amount)
        FROM InvoiceLineItem li
        WHERE li.type = 'MONTHLY_FEE' AND li.enrollment IS NOT NULL
          AND li.invoice.status = 'PAID'
          AND li.invoice.referenceMonth >= :monthFrom
          AND li.invoice.referenceMonth <= :monthTo
        GROUP BY li.enrollment.activity.sport
        ORDER BY SUM(li.amount) DESC
        """,
    )
    fun getRevenuePerSportBetween(monthFrom: String, monthTo: String): List<Array<Any>>
}
