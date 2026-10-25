package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.FinancialCategory
import pt.adcca.model.enums.FinancialCategoryType
import pt.adcca.repository.FinancialCategoryRepository
import pt.adcca.repository.FinancialEntryRepository

@Service
class FinancialCategoryService(
    private val categoryRepository: FinancialCategoryRepository,
    private val entryRepository: FinancialEntryRepository,
) {

    @Transactional(readOnly = true)
    fun findAll(): List<FinancialCategory> = categoryRepository.findAllByOrderByTypeAscNameAsc()

    @Transactional(readOnly = true)
    fun findById(id: UUID): FinancialCategory =
        categoryRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.FINANCIAL_CATEGORY_NOT_FOUND.format(id)) }

    @Transactional
    fun create(name: String, type: FinancialCategoryType): FinancialCategory {
        val trimmedName = name.trim()
        if (categoryRepository.existsByNameAndType(trimmedName, type)) {
            throw ConflictException(Messages.FINANCIAL_CATEGORY_DUPLICATE.format(trimmedName, type.name))
        }
        val category = FinancialCategory(
            name = trimmedName,
            type = type,
        )
        return categoryRepository.save(category)
    }

    /**
     * Renames and/or retypes a category. Entries take their type from their category, so a retype
     * moves every entry of the category to the other side of the report. System categories keep
     * the type the application depends on.
     */
    @Transactional
    fun update(id: UUID, name: String, type: FinancialCategoryType): FinancialCategory {
        val category = findById(id)
        if (category.isSystem && type != category.type) {
            throw ConflictException(Messages.FINANCIAL_CATEGORY_SYSTEM_TYPE_LOCKED.format(category.name))
        }
        val trimmedName = name.trim()
        if (categoryRepository.existsByNameAndTypeAndIdNot(trimmedName, type, id)) {
            throw ConflictException(Messages.FINANCIAL_CATEGORY_DUPLICATE.format(trimmedName, type.name))
        }
        category.name = trimmedName
        category.type = type
        return categoryRepository.save(category)
    }

    @Transactional
    fun delete(id: UUID) {
        val category = findById(id)
        if (category.isSystem) {
            throw ConflictException(Messages.FINANCIAL_CATEGORY_SYSTEM_PROTECTED.format(category.name))
        }
        if (entryRepository.existsByCategoryId(id)) {
            throw ConflictException(Messages.FINANCIAL_CATEGORY_HAS_ENTRIES.format(category.name))
        }
        categoryRepository.delete(category)
    }
}
