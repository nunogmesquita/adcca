package pt.adcca.repository

import java.math.BigDecimal
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.LineItemType

interface InvoiceLineItemRepository : JpaRepository<InvoiceLineItem, UUID> {
    fun findByInvoiceId(invoiceId: UUID): List<InvoiceLineItem>
    fun findByEnrollmentId(enrollmentId: UUID): List<InvoiceLineItem>

    fun findByColoniasEnrollmentId(coloniasEnrollmentId: UUID): List<InvoiceLineItem>

    fun findByFeriasDesportivasEnrollmentId(feriasDesportivasEnrollmentId: UUID): List<InvoiceLineItem>

    /** Per Férias booking: [id, sum] of what its invoices that aren't cancelled bill. */
    @Query(
        """
        SELECT li.feriasDesportivasEnrollment.id, SUM(li.amount - li.discount) FROM InvoiceLineItem li
        WHERE li.feriasDesportivasEnrollment IS NOT NULL
          AND li.invoice.status <> pt.adcca.model.InvoiceStatus.CANCELLED
        GROUP BY li.feriasDesportivasEnrollment.id
        """,
    )
    fun feriasBilledByBooking(): List<Array<Any>>

    /** (invoice id, edition name) for the Férias invoices among [invoiceIds]: they bill nothing else. */
    @Query(
        """
        SELECT DISTINCT li.invoice.id, li.feriasDesportivasEnrollment.edition.name FROM InvoiceLineItem li
        WHERE li.invoice.id IN :invoiceIds AND li.feriasDesportivasEnrollment IS NOT NULL
        """,
    )
    fun feriasEditionNames(invoiceIds: Collection<UUID>): List<Array<Any>>

    fun findByEquipmentOrderId(equipmentOrderId: UUID): List<InvoiceLineItem>

    /** Distinct invoices that carry at least one line item for the given enrollment. */
    @Query(
        """
        SELECT DISTINCT li.invoice FROM InvoiceLineItem li
        WHERE li.enrollment.id = :enrollmentId
        """,
    )
    fun findInvoicesForEnrollment(enrollmentId: UUID): List<pt.adcca.model.Invoice>

    /**
     * Total of the once-per-season charges (insurance / annual enrollment fee) of [type] already
     * billed to [athleteId] for [season], across all of the athlete's activities: an athlete pays
     * one of each per season, whatever the number of activities. Cancelled invoices charged nothing.
     */
    @Query(
        """
        SELECT COALESCE(SUM(li.amount - li.discount), 0)
        FROM InvoiceLineItem li
        WHERE li.type = :type
          AND li.athleteId = :athleteId
          AND li.season = :season
          AND li.invoice.status <> pt.adcca.model.InvoiceStatus.CANCELLED
        """,
    )
    fun sumSeasonCharge(
        athleteId: UUID,
        season: String,
        type: LineItemType,
    ): BigDecimal

    /** Colónias places on an invoice that isn't cancelled. */
    @Query(
        """
        SELECT li.coloniasEnrollment.id FROM InvoiceLineItem li
        WHERE li.coloniasEnrollment IS NOT NULL
          AND li.invoice.status <> pt.adcca.model.InvoiceStatus.CANCELLED
        """,
    )
    fun coloniasBilled(): List<UUID>

    /**
     * Colónias places on an off-cycle invoice still in DRAFT: the catch-up invoice was made but its
     * delivery failed, so the parent has no payment data. Regular DRAFTs are healed by the daily run.
     */
    @Query(
        """
        SELECT li.coloniasEnrollment.id FROM InvoiceLineItem li
        WHERE li.coloniasEnrollment IS NOT NULL
          AND li.invoice.offCycle = true
          AND li.invoice.status = pt.adcca.model.InvoiceStatus.DRAFT
        """,
    )
    fun coloniasInUnsentDraft(): List<UUID>

    /** The off-cycle DRAFT invoice holding the colónias place [placeId], if its delivery failed. */
    @Query(
        """
        SELECT li.invoice.id FROM InvoiceLineItem li
        WHERE li.coloniasEnrollment.id = :placeId
          AND li.invoice.offCycle = true
          AND li.invoice.status = pt.adcca.model.InvoiceStatus.DRAFT
        """,
    )
    fun unsentDraftForColonias(placeId: UUID): List<UUID>

    /** Enrollments whose monthly fee for [referenceMonth] is already on one of the parent's live invoices. */
    @Query(
        """
        SELECT li.enrollment.id FROM InvoiceLineItem li
        WHERE li.invoice.parent.id = :parentId AND li.invoice.referenceMonth = :referenceMonth
          AND li.invoice.status <> pt.adcca.model.InvoiceStatus.CANCELLED
          AND li.type = pt.adcca.model.LineItemType.MONTHLY_FEE AND li.enrollment IS NOT NULL
        """,
    )
    fun enrollmentsBilledFor(parentId: UUID, referenceMonth: String): List<UUID>

    /** Athletes whose fixed monthly fee for [referenceMonth] is already on one of the parent's live invoices. */
    @Query(
        """
        SELECT li.athleteId FROM InvoiceLineItem li
        WHERE li.invoice.parent.id = :parentId AND li.invoice.referenceMonth = :referenceMonth
          AND li.invoice.status <> pt.adcca.model.InvoiceStatus.CANCELLED
          AND li.type = pt.adcca.model.LineItemType.MONTHLY_FEE AND li.enrollment IS NULL
          AND li.athleteId IS NOT NULL
        """,
    )
    fun fixedFeesBilledFor(parentId: UUID, referenceMonth: String): List<UUID>

    /** Colónias places already on one of the parent's live invoices. */
    @Query(
        """
        SELECT li.coloniasEnrollment.id FROM InvoiceLineItem li
        WHERE li.invoice.parent.id = :parentId AND li.coloniasEnrollment IS NOT NULL
          AND li.invoice.status <> pt.adcca.model.InvoiceStatus.CANCELLED
        """,
    )
    fun coloniasBilledFor(parentId: UUID): List<UUID>

    /** Férias places already on one of the parent's live invoices. */

    @Query(
        """
        SELECT li.enrollment.activity.sport, SUM(li.amount - li.discount)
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
        SELECT li.enrollment.activity.sport, SUM(li.amount - li.discount)
        FROM InvoiceLineItem li
        WHERE li.type = 'MONTHLY_FEE' AND li.enrollment IS NOT NULL
          AND li.invoice.status = 'PAID'
          AND li.invoice.referenceMonth >= :monthFrom
          AND li.invoice.referenceMonth <= :monthTo
        GROUP BY li.enrollment.activity.sport
        ORDER BY SUM(li.amount - li.discount) DESC
        """,
    )
    fun getRevenuePerSportBetween(monthFrom: String, monthTo: String): List<Array<Any>>

    /**
     * Line amounts of PAID invoices in the `yyyy-MM` [monthFrom]..[monthTo] window, net of the line
     * discount, grouped by line item type. Feeds the revenue breakdown of the financial report.
     */
    @Query(
        """
        SELECT li.type, SUM(li.amount - li.discount)
        FROM InvoiceLineItem li
        WHERE li.invoice.status = 'PAID'
          AND li.invoice.referenceMonth >= :monthFrom
          AND li.invoice.referenceMonth <= :monthTo
        GROUP BY li.type
        """,
    )
    fun sumPaidAmountByTypeBetween(monthFrom: String, monthTo: String): List<Array<Any>>
}
