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

    @Column(name = "is_kit_item", nullable = false)
    var isKitItem: Boolean = false,

    @Column(name = "kit_group", length = 100)
    var kitGroup: String? = null,

    @Column(name = "sort_order", nullable = false)
    var sortOrder: Int = 0,

    /** Legacy static path of a seed image; cleared once the image is moved to S3. */
    @Column(name = "image_url")
    var imageUrl: String? = null,

    @Column(name = "image_document_id")
    var imageDocumentId: UUID? = null,

    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "available_sizes", columnDefinition = "varchar[]")
    var availableSizes: List<String>? = null,

    @Column(nullable = false)
    var active: Boolean = true,
) {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(updatable = false, nullable = false)
    var id: UUID? = null
}
