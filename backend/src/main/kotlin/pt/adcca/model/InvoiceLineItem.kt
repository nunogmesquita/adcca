package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.PrePersist
import jakarta.persistence.Table
import java.math.BigDecimal
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "invoice_line_items")
class InvoiceLineItem(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "invoice_id", nullable = false)
    var invoice: Invoice,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "enrollment_id")
    var enrollment: Enrollment? = null,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "equipment_order_id")
    var equipmentOrder: EquipmentOrder? = null,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "ferias_desportivas_enrollment_id")
    var feriasDesportivasEnrollment: FeriasDesportivasEnrollment? = null,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "colonias_enrollment_id")
    var coloniasEnrollment: ColoniasEnrollment? = null,

    @Column(nullable = false, length = 500)
    var description: String,

    @Column(nullable = false, precision = 10, scale = 2)
    var amount: BigDecimal,

    /** VAT rate as a percentage (e.g. 23.00). ADCCA fees are currently exempt, so defaults to 0. */
    @Column(name = "vat_rate", nullable = false, precision = 5, scale = 2)
    var vatRate: BigDecimal = BigDecimal.ZERO,

    /** Per-line discount in currency, taken off [amount]. Defaults to 0 (no discount). */
    @Column(nullable = false, precision = 10, scale = 2)
    var discount: BigDecimal = BigDecimal.ZERO,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    var type: LineItemType,

    /**
     * Set on once-per-season charges, so they keep counting after their enrollment is gone, and on an
     * athlete's fixed monthly fee, so the month is not billed twice.
     */
    @Column(name = "athlete_id")
    var athleteId: UUID? = null,

    @Column(length = 20)
    var season: String? = null,

    /** The sport of [enrollment] when it was billed, which the enrollment may have left since. */
    @Column(length = 50, updatable = false)
    val sport: String? = enrollment?.activity?.sport,
) {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(updatable = false, nullable = false)
    var id: UUID? = null

    @Column(name = "created_at", nullable = false, updatable = false)
    var createdAt: Instant? = null

    /** What the line bills: [amount] (before discount) minus [discount]. */
    val netAmount: BigDecimal get() = amount.subtract(discount)

    @PrePersist
    fun prePersist() {
        createdAt = Instant.now()
    }
}

enum class LineItemType {
    MONTHLY_FEE, INSURANCE, ENROLLMENT_FEE, EQUIPMENT, FERIAS_DESPORTIVAS, COLONIAS, CREDIT,
    ;

    /**
     * Short "Código" shown in the receipt line-items table. Kept compact to fit the Código column
     * on the Recibo, mirroring the reference receipt layout.
     */
    val receiptCode: String
        get() = when (this) {
            MONTHLY_FEE -> "Mensalidade"
            INSURANCE -> "Seguro"
            ENROLLMENT_FEE -> "Taxa Insc"
            EQUIPMENT -> "Equipamento"
            FERIAS_DESPORTIVAS -> "Férias Desp"
            COLONIAS -> "Colónias"
            CREDIT -> "Crédito"
        }
}
