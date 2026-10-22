package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import pt.adcca.model.enums.FinancialCategoryType
import pt.adcca.model.enums.FinancialSystemKey

@Entity
@Table(name = "financial_categories")
class FinancialCategory(

    @Column(nullable = false, length = 100)
    var name: String,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    var type: FinancialCategoryType,

    @Enumerated(EnumType.STRING)
    @Column(name = "system_key", length = 30)
    val systemKey: FinancialSystemKey? = null,

) : BaseEntity() {
    val isSystem: Boolean get() = systemKey != null
    val allowsManualEntries: Boolean get() = systemKey?.allowsManualEntries ?: true
}
