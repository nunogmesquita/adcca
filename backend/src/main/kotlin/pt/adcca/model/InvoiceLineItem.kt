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
    @JoinColumn(name = "colonia_enrollment_id")
    var coloniaEnrollment: ColoniaEnrollment? = null,

    @Column(nullable = false, length = 500)
    var description: String,

    @Column(nullable = false, precision = 10, scale = 2)
    var amount: BigDecimal,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    var type: LineItemType,
) {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(updatable = false, nullable = false)
    var id: UUID? = null

    @Column(name = "created_at", nullable = false, updatable = false)
    var createdAt: Instant? = null

    @PrePersist
    fun prePersist() {
        createdAt = Instant.now()
    }
}

enum class LineItemType {
    MONTHLY_FEE, INSURANCE, ENROLLMENT_FEE, EQUIPMENT, FERIAS_DESPORTIVAS, COLONIA, CREDIT
}
