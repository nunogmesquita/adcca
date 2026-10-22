package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.FinancialCategory
import pt.adcca.model.enums.FinancialCategoryType
import pt.adcca.model.enums.FinancialSystemKey

interface FinancialCategoryRepository : JpaRepository<FinancialCategory, UUID> {
    fun findBySystemKey(systemKey: FinancialSystemKey): FinancialCategory?
    fun findAllByOrderByTypeAscNameAsc(): List<FinancialCategory>
    fun existsByNameAndType(name: String, type: FinancialCategoryType): Boolean
    fun existsByNameAndTypeAndIdNot(name: String, type: FinancialCategoryType, id: UUID): Boolean
}
