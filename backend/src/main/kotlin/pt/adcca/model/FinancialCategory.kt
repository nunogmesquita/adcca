package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import pt.adcca.model.enums.FinancialCategoryType

@Entity
@Table(name = "financial_categories")
class FinancialCategory(

    @Column(nullable = false, length = 100)
    var name: String,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    var type: FinancialCategoryType,

    @Column(name = "is_default", nullable = false)
    var isDefault: Boolean = false,

) : BaseEntity()
