package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes
import java.math.BigDecimal

@Entity
@Table(name = "equipment_orders")
class EquipmentOrder(

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "athlete_id", nullable = false)
    var athlete: Athlete,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id", nullable = false)
    var parent: Parent,

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "items", columnDefinition = "jsonb", nullable = false)
    var items: List<OrderItem> = emptyList(),

    @Column(name = "total_amount", nullable = false, precision = 10, scale = 2)
    var totalAmount: BigDecimal,

    @Column(name = "billing_month", nullable = false, length = 7)
    var billingMonth: String,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var status: EquipmentOrderStatus = EquipmentOrderStatus.PENDING,

) : BaseEntity()

data class OrderItem(
    val itemId: String,
    val name: String,
    val quantity: Int = 1,
    val price: BigDecimal = BigDecimal.ZERO,
    val size: String? = null,
)

enum class EquipmentOrderStatus {
    PENDING, AWAITING, COMPLETED, CANCELLED
}
