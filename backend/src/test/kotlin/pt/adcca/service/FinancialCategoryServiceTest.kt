package pt.adcca.service

import java.time.Instant
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.error.ConflictException
import pt.adcca.error.NotFoundException
import pt.adcca.model.FinancialCategory
import pt.adcca.model.enums.FinancialCategoryType
import pt.adcca.model.enums.FinancialSystemKey
import pt.adcca.repository.FinancialCategoryRepository
import pt.adcca.repository.FinancialEntryRepository

@ExtendWith(MockitoExtension::class)
class FinancialCategoryServiceTest {

    @InjectMocks
    private lateinit var service: FinancialCategoryService

    @Mock
    private lateinit var categoryRepository: FinancialCategoryRepository

    @Mock
    private lateinit var entryRepository: FinancialEntryRepository

    private fun createCategory(
        name: String = "Manutenção",
        type: FinancialCategoryType = FinancialCategoryType.COST,
        systemKey: FinancialSystemKey? = null,
    ): FinancialCategory {
        val category = FinancialCategory(name = name, type = type, systemKey = systemKey)
        category.id = UUID.randomUUID()
        category.createdAt = Instant.now()
        category.updatedAt = Instant.now()
        return category
    }

    @Test
    fun `findAll returns categories ordered`() {
        val categories = listOf(
            createCategory("Material", FinancialCategoryType.COST),
            createCategory("Aluguer", FinancialCategoryType.REVENUE),
        )
        whenever(categoryRepository.findAllByOrderByTypeAscNameAsc()).thenReturn(categories)

        val result = service.findAll()

        assertEquals(2, result.size)
        verify(categoryRepository).findAllByOrderByTypeAscNameAsc()
    }

    @Test
    fun `findById returns category when exists`() {
        val category = createCategory()
        whenever(categoryRepository.findById(category.id!!)).thenReturn(Optional.of(category))

        val result = service.findById(category.id!!)

        assertEquals(category.name, result.name)
    }

    @Test
    fun `findById throws NotFoundException when not exists`() {
        val id = UUID.randomUUID()
        whenever(categoryRepository.findById(id)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.findById(id)
        }
    }

    @Test
    fun `create succeeds with unique name and type`() {
        whenever(categoryRepository.existsByNameAndType("Patrocínios", FinancialCategoryType.REVENUE))
            .thenReturn(false)
        whenever(categoryRepository.save(any<FinancialCategory>())).thenAnswer { it.arguments[0] }

        val result = service.create("Patrocínios", FinancialCategoryType.REVENUE)

        assertEquals("Patrocínios", result.name)
        assertEquals(FinancialCategoryType.REVENUE, result.type)
        assertFalse(result.isSystem)
    }

    @Test
    fun `create trims name`() {
        whenever(categoryRepository.existsByNameAndType("Patrocínios", FinancialCategoryType.REVENUE))
            .thenReturn(false)
        whenever(categoryRepository.save(any<FinancialCategory>())).thenAnswer { it.arguments[0] }

        val result = service.create("  Patrocínios  ", FinancialCategoryType.REVENUE)

        assertEquals("Patrocínios", result.name)
    }

    @Test
    fun `create throws ConflictException when duplicate name and type`() {
        whenever(categoryRepository.existsByNameAndType("Manutenção", FinancialCategoryType.COST))
            .thenReturn(true)

        assertThrows(ConflictException::class.java) {
            service.create("Manutenção", FinancialCategoryType.COST)
        }
    }

    @Test
    fun `update succeeds with unique name`() {
        val category = createCategory("Old Name")
        whenever(categoryRepository.findById(category.id!!)).thenReturn(Optional.of(category))
        whenever(
            categoryRepository.existsByNameAndTypeAndIdNot("New Name", category.type, category.id!!),
        ).thenReturn(false)
        whenever(categoryRepository.save(any<FinancialCategory>())).thenAnswer { it.arguments[0] }

        val result = service.update(category.id!!, "New Name", category.type)

        assertEquals("New Name", result.name)
    }

    @Test
    fun `update throws ConflictException when duplicate name and type`() {
        val category = createCategory("Old Name")
        whenever(categoryRepository.findById(category.id!!)).thenReturn(Optional.of(category))
        whenever(
            categoryRepository.existsByNameAndTypeAndIdNot("Duplicate", category.type, category.id!!),
        ).thenReturn(true)

        assertThrows(ConflictException::class.java) {
            service.update(category.id!!, "Duplicate", category.type)
        }
    }

    @Test
    fun `update throws NotFoundException when category not found`() {
        val id = UUID.randomUUID()
        whenever(categoryRepository.findById(id)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.update(id, "Any Name", FinancialCategoryType.COST)
        }
    }

    @Test
    fun `delete succeeds when no entries reference category`() {
        val category = createCategory()
        whenever(categoryRepository.findById(category.id!!)).thenReturn(Optional.of(category))
        whenever(entryRepository.existsByCategoryId(category.id!!)).thenReturn(false)

        service.delete(category.id!!)

        verify(categoryRepository).delete(category)
    }

    @Test
    fun `delete throws ConflictException when entries reference category`() {
        val category = createCategory()
        whenever(categoryRepository.findById(category.id!!)).thenReturn(Optional.of(category))
        whenever(entryRepository.existsByCategoryId(category.id!!)).thenReturn(true)

        assertThrows(ConflictException::class.java) {
            service.delete(category.id!!)
        }
    }

    @Test
    fun `delete throws ConflictException for a system category`() {
        val category = createCategory(systemKey = FinancialSystemKey.HONORARIOS)
        whenever(categoryRepository.findById(category.id!!)).thenReturn(Optional.of(category))

        assertThrows(ConflictException::class.java) {
            service.delete(category.id!!)
        }
        verify(categoryRepository, never()).delete(category)
    }

    @Test
    fun `update renames a system category`() {
        val category = createCategory("Mensalidades", FinancialCategoryType.REVENUE, FinancialSystemKey.MONTHLY_FEE)
        whenever(categoryRepository.findById(category.id!!)).thenReturn(Optional.of(category))
        whenever(
            categoryRepository.existsByNameAndTypeAndIdNot("Quotas", category.type, category.id!!),
        ).thenReturn(false)
        whenever(categoryRepository.save(any<FinancialCategory>())).thenAnswer { it.arguments[0] }

        val result = service.update(category.id!!, "Quotas", category.type)

        assertEquals("Quotas", result.name)
        assertEquals(FinancialSystemKey.MONTHLY_FEE, result.systemKey)
    }

    @Test
    fun `update moves a category to the other type`() {
        val category = createCategory("Patrocínios", FinancialCategoryType.COST)
        whenever(categoryRepository.findById(category.id!!)).thenReturn(Optional.of(category))
        whenever(
            categoryRepository.existsByNameAndTypeAndIdNot("Patrocínios", FinancialCategoryType.REVENUE, category.id!!),
        ).thenReturn(false)
        whenever(categoryRepository.save(any<FinancialCategory>())).thenAnswer { it.arguments[0] }

        val result = service.update(category.id!!, "Patrocínios", FinancialCategoryType.REVENUE)

        assertEquals(FinancialCategoryType.REVENUE, result.type)
    }

    @Test
    fun `update throws ConflictException when the new type already has the name`() {
        val category = createCategory("Patrocínios", FinancialCategoryType.COST)
        whenever(categoryRepository.findById(category.id!!)).thenReturn(Optional.of(category))
        whenever(
            categoryRepository.existsByNameAndTypeAndIdNot("Patrocínios", FinancialCategoryType.REVENUE, category.id!!),
        ).thenReturn(true)

        assertThrows(ConflictException::class.java) {
            service.update(category.id!!, "Patrocínios", FinancialCategoryType.REVENUE)
        }
    }

    @Test
    fun `update throws ConflictException when retyping a system category`() {
        val category = createCategory("Honorários", FinancialCategoryType.COST, FinancialSystemKey.HONORARIOS)
        whenever(categoryRepository.findById(category.id!!)).thenReturn(Optional.of(category))

        assertThrows(ConflictException::class.java) {
            service.update(category.id!!, "Honorários", FinancialCategoryType.REVENUE)
        }
        verify(categoryRepository, never()).save(any<FinancialCategory>())
    }

    @Test
    fun `delete throws NotFoundException when category not found`() {
        val id = UUID.randomUUID()
        whenever(categoryRepository.findById(id)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.delete(id)
        }
    }
}
