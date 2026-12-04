package pt.adcca.service

import java.math.BigDecimal
import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.Spy
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.TestClock
import pt.adcca.error.ConflictException
import pt.adcca.error.NotFoundException
import pt.adcca.model.FinancialCategory
import pt.adcca.model.FinancialEntry
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.FinancialCategoryType
import pt.adcca.model.enums.FinancialSystemKey
import pt.adcca.repository.FinancialCategoryRepository
import pt.adcca.repository.FinancialEntryRepository

@ExtendWith(MockitoExtension::class)
class FinancialEntryServiceTest {

    @Spy
    private var clock: Clock = TestClock()

    @InjectMocks
    private lateinit var service: FinancialEntryService

    @Mock
    private lateinit var entryRepository: FinancialEntryRepository

    @Mock
    private lateinit var categoryRepository: FinancialCategoryRepository

    @Mock
    private lateinit var attachments: PaymentAttachmentService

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

    private fun createEntry(
        category: FinancialCategory = createCategory(),
        description: String = "Reparação telhado",
        amount: BigDecimal = BigDecimal("500.00"),
        date: LocalDate = LocalDate.of(2024, 3, 15),
        isRecurring: Boolean = false,
        parentEntry: FinancialEntry? = null,
    ): FinancialEntry {
        val entry = FinancialEntry(
            category = category,
            description = description,
            amount = amount,
            date = date,
            isRecurring = isRecurring,
            parentEntry = parentEntry,
        )
        entry.id = UUID.randomUUID()
        entry.createdAt = Instant.now()
        entry.updatedAt = Instant.now()
        return entry
    }

    @Test
    fun `findById returns entry when exists`() {
        val entry = createEntry()
        whenever(entryRepository.findById(entry.id!!)).thenReturn(Optional.of(entry))

        val result = service.findById(entry.id!!)

        assertEquals(entry.description, result.description)
    }

    @Test
    fun `findById throws NotFoundException when not exists`() {
        val id = UUID.randomUUID()
        whenever(entryRepository.findById(id)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.findById(id)
        }
    }

    @Test
    fun `create succeeds with valid category`() {
        val category = createCategory()
        whenever(categoryRepository.findById(category.id!!)).thenReturn(Optional.of(category))
        whenever(entryRepository.save(any<FinancialEntry>())).thenAnswer { it.arguments[0] }

        val result = service.create(
            categoryId = category.id!!,
            description = "New entry",
            amount = BigDecimal("200.00"),
            date = LocalDate.of(2024, 5, 1),
            isRecurring = false,
            recurrenceEnd = null,
        )

        assertEquals("New entry", result.description)
        assertEquals(BigDecimal("200.00"), result.amount)
        assertEquals(category, result.category)
    }

    @Test
    fun `create rejects a category fed by invoices`() {
        val category = createCategory("Mensalidades", FinancialCategoryType.REVENUE, FinancialSystemKey.MONTHLY_FEE)
        whenever(categoryRepository.findById(category.id!!)).thenReturn(Optional.of(category))

        assertThrows(ConflictException::class.java) {
            service.create(category.id!!, "Manual", BigDecimal("10.00"), LocalDate.of(2024, 5, 1), false, null)
        }
        verify(entryRepository, never()).save(any<FinancialEntry>())
    }

    @Test
    fun `create accepts the Honorarios system category`() {
        val category = createCategory("Honorários", FinancialCategoryType.COST, FinancialSystemKey.HONORARIOS)
        whenever(categoryRepository.findById(category.id!!)).thenReturn(Optional.of(category))
        whenever(entryRepository.save(any<FinancialEntry>())).thenAnswer { it.arguments[0] }

        val result = service.create(category.id!!, "Pagamento", BigDecimal("10.00"), LocalDate.of(2024, 5, 1), false, null)

        assertEquals(category, result.category)
    }

    @Test
    fun `create trims description`() {
        val category = createCategory()
        whenever(categoryRepository.findById(category.id!!)).thenReturn(Optional.of(category))
        whenever(entryRepository.save(any<FinancialEntry>())).thenAnswer { it.arguments[0] }

        val result = service.create(
            categoryId = category.id!!,
            description = "  Trimmed  ",
            amount = BigDecimal("100.00"),
            date = TestClock.TODAY,
            isRecurring = false,
            recurrenceEnd = null,
        )

        assertEquals("Trimmed", result.description)
    }

    @Test
    fun `create throws NotFoundException when category not found`() {
        val categoryId = UUID.randomUUID()
        whenever(categoryRepository.findById(categoryId)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.create(
                categoryId = categoryId,
                description = "Entry",
                amount = BigDecimal("100.00"),
                date = TestClock.TODAY,
                isRecurring = false,
                recurrenceEnd = null,
            )
        }
    }

    @Test
    fun `create sets recurring fields correctly`() {
        val category = createCategory()
        val endDate = LocalDate.of(2025, 12, 31)
        whenever(categoryRepository.findById(category.id!!)).thenReturn(Optional.of(category))
        whenever(entryRepository.save(any<FinancialEntry>())).thenAnswer { it.arguments[0] }

        val result = service.create(
            categoryId = category.id!!,
            description = "Monthly maintenance",
            amount = BigDecimal("150.00"),
            date = LocalDate.of(2024, 1, 1),
            isRecurring = true,
            recurrenceEnd = endDate,
        )

        assertEquals(true, result.isRecurring)
        assertEquals(endDate, result.recurrenceEnd)
    }

    @Test
    fun `update modifies entry fields`() {
        val entry = createEntry()
        whenever(entryRepository.findById(entry.id!!)).thenReturn(Optional.of(entry))
        whenever(entryRepository.save(any<FinancialEntry>())).thenAnswer { it.arguments[0] }

        val result = service.update(
            id = entry.id!!,
            categoryId = null,
            description = "Updated description",
            amount = BigDecimal("750.00"),
            date = LocalDate.of(2024, 6, 1),
            recurrenceEnd = null,
        )

        assertEquals("Updated description", result.description)
        assertEquals(BigDecimal("750.00"), result.amount)
        assertEquals(LocalDate.of(2024, 6, 1), result.date)
    }

    @Test
    fun `update throws NotFoundException when entry not found`() {
        val id = UUID.randomUUID()
        whenever(entryRepository.findById(id)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.update(
                id = id,
                categoryId = null,
                description = "Any",
                amount = BigDecimal("100.00"),
                date = TestClock.TODAY,
                recurrenceEnd = null,
            )
        }
    }

    @Test
    fun `delete removes single non-recurring entry`() {
        val entry = createEntry(isRecurring = false)
        whenever(entryRepository.findById(entry.id!!)).thenReturn(Optional.of(entry))

        service.delete(entry.id!!)

        verify(entryRepository).delete(entry)
        verify(attachments).deleteAllFor(EntityType.FINANCIAL_ENTRY, entry.id!!)
        verify(entryRepository, never()).deleteByParentEntryIdAndDateAfter(any(), any())
    }

    @Test
    fun `delete recurring template cascades future generated children`() {
        val template = createEntry(isRecurring = true)
        whenever(entryRepository.findById(template.id!!)).thenReturn(Optional.of(template))

        service.delete(template.id!!)

        verify(entryRepository).deleteByParentEntryIdAndDateAfter(template.id!!, TestClock.TODAY)
        verify(entryRepository).delete(template)
    }

    @Test
    fun `delete generated entry (has parentEntry) does not cascade`() {
        val template = createEntry(isRecurring = true)
        val generated = createEntry(isRecurring = false, parentEntry = template)
        whenever(entryRepository.findById(generated.id!!)).thenReturn(Optional.of(generated))

        service.delete(generated.id!!)

        verify(entryRepository).delete(generated)
        verify(entryRepository, never()).deleteByParentEntryIdAndDateAfter(any(), any())
    }

    @Test
    fun `delete throws NotFoundException when entry not found`() {
        val id = UUID.randomUUID()
        whenever(entryRepository.findById(id)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.delete(id)
        }
    }
}
