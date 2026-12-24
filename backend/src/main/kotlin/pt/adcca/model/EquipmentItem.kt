package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.Table
import java.math.BigDecimal
import java.util.UUID
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

@Entity
@Table(name = "equipment_items")
class EquipmentItem(

    @Column(nullable = false)
    var name: String,

    @Column(nullable = false, length = 50)
    var category: String,

    @Column(length = 50)
    var sport: String? = null,

    @Column(length = 50)
    var level: String? = null,

    @Column(nullable = false, precision = 10, scale = 2)
    var price: BigDecimal,

    @Column(name = "sort_order", nullable = false)
    var sortOrder: Int = 0,

    @Column(name = "image_document_id")
    var imageDocumentId: UUID? = null,

    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "available_sizes", columnDefinition = "varchar[]")
    var availableSizes: List<String>? = null,

    @Column(nullable = false)
    var active: Boolean = true,

    /** Also sold to the public in the Loja. */
    @Column(name = "in_shop", nullable = false)
    var inShop: Boolean = false,

    /** Shown on the article's page in the Loja. */
    @Column(length = 500)
    var description: String? = null,

    /** "Esgotado" in the Loja only: families and coaches can still order it. */
    @Column(name = "shop_sold_out", nullable = false)
    var shopSoldOut: Boolean = false,

    /** The sizes sold out in the Loja, out of [availableSizes]. */
    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "shop_sold_out_sizes", columnDefinition = "varchar[]", nullable = false)
    var shopSoldOutSizes: List<String> = emptyList(),
) {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(updatable = false, nullable = false)
    var id: UUID? = null
}
