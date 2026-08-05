package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.FinancialCategory
import pt.adcca.model.enums.FinancialCategoryType
import java.util.UUID

interface FinancialCategoryRepository : JpaRepository<FinancialCategory, UUID> {
    fun findByType(type: FinancialCategoryType): List<FinancialCategory>
    fun findAllByOrderByTypeAscNameAsc(): List<FinancialCategory>
    fun existsByNameAndType(name: String, type: FinancialCategoryType): Boolean
    fun existsByNameAndTypeAndIdNot(name: String, type: FinancialCategoryType, id: UUID): Boolean
}
