package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.argThat
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.model.Coach
import pt.adcca.model.FinancialCategory
import pt.adcca.model.FinancialEntry
import pt.adcca.model.enums.FinancialCategoryType
import pt.adcca.repository.FinancialEntryRepository

@ExtendWith(MockitoExtension::class)
class RecurringEntryServiceTest {

    @InjectMocks
    private lateinit var service: RecurringEntryService

    @Mock
    private lateinit var entryRepository: FinancialEntryRepository

    private fun createCategory(): FinancialCategory {
        val category = FinancialCategory(name = "Manutenção", type = FinancialCategoryType.COST)
        category.id = UUID.randomUUID()
        category.createdAt = Instant.now()
        category.updatedAt = Instant.now()
        return category
    }

    private fun createTemplate(
        recurrenceEnd: LocalDate? = null,
        category: FinancialCategory = createCategory(),
        date: LocalDate = LocalDate.of(2024, 1, 1),
    ): FinancialEntry {
        val entry = FinancialEntry(
            category = category,
            description = "Monthly maintenance",
            amount = BigDecimal("150.00"),
            date = date,
            isRecurring = true,
            recurrenceEnd = recurrenceEnd,
        )
        entry.id = UUID.randomUUID()
        entry.createdAt = Instant.now()
        entry.updatedAt = Instant.now()
        return entry
    }

    @Test
    fun `generates entry for active template`() {
        val template = createTemplate()
        val referenceDate = LocalDate.of(2024, 6, 1)

        whenever(entryRepository.findByIsRecurringTrueAndParentEntryIsNull()).thenReturn(listOf(template))
        whenever(
            entryRepository.existsByParentEntryIdAndDateBetween(
                template.id!!,
                LocalDate.of(2024, 6, 1),
                LocalDate.of(2024, 6, 30),
            ),
        ).thenReturn(false)
        whenever(entryRepository.save(any<FinancialEntry>())).thenAnswer { it.arguments[0] }

        val count = service.generateForMonth(referenceDate)

        assertEquals(1, count)
        verify(entryRepository).save(argThat<FinancialEntry> {
            this.parentEntry == template &&
                    this.date == LocalDate.of(
                2024,
                6,
                1
            ) && !this.isRecurring && this.amount == BigDecimal("150.00") && this.description == "Monthly maintenance"
        })
    }

    @Test
    fun `skips template when already generated for month (idempotent)`() {
        val template = createTemplate()
        val referenceDate = LocalDate.of(2024, 6, 15)

        whenever(entryRepository.findByIsRecurringTrueAndParentEntryIsNull()).thenReturn(listOf(template))
        whenever(
            entryRepository.existsByParentEntryIdAndDateBetween(
                template.id!!,
                LocalDate.of(2024, 6, 1),
                LocalDate.of(2024, 6, 30),
            ),
        ).thenReturn(true)

        val count = service.generateForMonth(referenceDate)

        assertEquals(0, count)
        verify(entryRepository, never()).save(any<FinancialEntry>())
    }

    @Test
    fun `catches up later in the month, and dates the copy on the 1st`() {
        val template = createTemplate()
        whenever(entryRepository.findByIsRecurringTrueAndParentEntryIsNull()).thenReturn(listOf(template))
        whenever(entryRepository.save(any<FinancialEntry>())).thenAnswer { it.arguments[0] }

        assertEquals(1, service.generateForMonth(LocalDate.of(2024, 6, 3)))

        verify(entryRepository).save(argThat<FinancialEntry> { date == LocalDate.of(2024, 6, 1) })
        assertEquals(LocalDate.of(2024, 6, 1), template.lastGeneratedMonth)
    }

    @Test
    fun `a copy the admin deleted does not come back, and the next month has its own`() {
        val template = createTemplate().apply { lastGeneratedMonth = LocalDate.of(2024, 6, 1) }
        whenever(entryRepository.findByIsRecurringTrueAndParentEntryIsNull()).thenReturn(listOf(template))
        whenever(entryRepository.save(any<FinancialEntry>())).thenAnswer { it.arguments[0] }

        assertEquals(0, service.generateForMonth(LocalDate.of(2024, 6, 16)))
        assertEquals(1, service.generateForMonth(LocalDate.of(2024, 7, 1)))
    }

    @Test
    fun `counts a month whose copy was already there as done`() {
        val template = createTemplate()
        whenever(entryRepository.findByIsRecurringTrueAndParentEntryIsNull()).thenReturn(listOf(template))
        whenever(entryRepository.existsByParentEntryIdAndDateBetween(any(), any(), any())).thenReturn(true)

        service.generateForMonth(LocalDate.of(2024, 6, 2))

        assertEquals(LocalDate.of(2024, 6, 1), template.lastGeneratedMonth)
    }

    @Test
    fun `skips a template in its own month`() {
        val template = createTemplate(date = LocalDate.of(2024, 6, 15))

        whenever(entryRepository.findByIsRecurringTrueAndParentEntryIsNull()).thenReturn(listOf(template))

        val count = service.generateForMonth(LocalDate.of(2024, 6, 20))

        assertEquals(0, count)
        verify(entryRepository, never()).save(any<FinancialEntry>())
    }

    @Test
    fun `skips a template dated after the target month`() {
        val template = createTemplate(date = LocalDate.of(2024, 9, 1))

        whenever(entryRepository.findByIsRecurringTrueAndParentEntryIsNull()).thenReturn(listOf(template))

        val count = service.generateForMonth(LocalDate.of(2024, 6, 1))

        assertEquals(0, count)
        verify(entryRepository, never()).save(any<FinancialEntry>())
    }

    @Test
    fun `generates in the month after the template`() {
        val template = createTemplate(date = LocalDate.of(2024, 5, 31))

        whenever(entryRepository.findByIsRecurringTrueAndParentEntryIsNull()).thenReturn(listOf(template))
        whenever(entryRepository.save(any<FinancialEntry>())).thenAnswer { it.arguments[0] }

        val count = service.generateForMonth(LocalDate.of(2024, 6, 1))

        assertEquals(1, count)
    }

    @Test
    fun `skips expired template`() {
        val template = createTemplate(recurrenceEnd = LocalDate.of(2024, 3, 31))
        val referenceDate = LocalDate.of(2024, 6, 1)

        whenever(entryRepository.findByIsRecurringTrueAndParentEntryIsNull()).thenReturn(listOf(template))

        val count = service.generateForMonth(referenceDate)

        assertEquals(0, count)
        verify(entryRepository, never()).save(any<FinancialEntry>())
    }

    @Test
    fun `generates when recurrenceEnd is same month`() {
        val template = createTemplate(recurrenceEnd = LocalDate.of(2024, 6, 30))
        val referenceDate = LocalDate.of(2024, 6, 1)

        whenever(entryRepository.findByIsRecurringTrueAndParentEntryIsNull()).thenReturn(listOf(template))
        whenever(
            entryRepository.existsByParentEntryIdAndDateBetween(
                template.id!!,
                LocalDate.of(2024, 6, 1),
                LocalDate.of(2024, 6, 30),
            ),
        ).thenReturn(false)
        whenever(entryRepository.save(any<FinancialEntry>())).thenAnswer { it.arguments[0] }

        val count = service.generateForMonth(referenceDate)

        assertEquals(1, count)
    }

    @Test
    fun `generates for multiple templates`() {
        val template1 = createTemplate()
        val template2 = createTemplate()
        val referenceDate = LocalDate.of(2024, 8, 1)

        whenever(entryRepository.findByIsRecurringTrueAndParentEntryIsNull())
            .thenReturn(listOf(template1, template2))
        whenever(entryRepository.existsByParentEntryIdAndDateBetween(any(), any(), any()))
            .thenReturn(false)
        whenever(entryRepository.save(any<FinancialEntry>())).thenAnswer { it.arguments[0] }

        val count = service.generateForMonth(referenceDate)

        assertEquals(2, count)
    }

    @Test
    fun `generated child carries the template coach`() {
        val coach = Coach(name = "Coach A")
        coach.id = UUID.randomUUID()
        coach.createdAt = Instant.now()
        val template = createTemplate()
        template.coach = coach
        val referenceDate = LocalDate.of(2024, 6, 1)

        whenever(entryRepository.findByIsRecurringTrueAndParentEntryIsNull()).thenReturn(listOf(template))
        whenever(
            entryRepository.existsByParentEntryIdAndDateBetween(
                template.id!!,
                LocalDate.of(2024, 6, 1),
                LocalDate.of(2024, 6, 30),
            ),
        ).thenReturn(false)
        whenever(entryRepository.save(any<FinancialEntry>())).thenAnswer { it.arguments[0] }

        service.generateForMonth(referenceDate)

        verify(entryRepository).save(argThat<FinancialEntry> { this.coach == coach })
    }

    @Test
    fun `returns zero when no templates exist`() {
        whenever(entryRepository.findByIsRecurringTrueAndParentEntryIsNull()).thenReturn(emptyList())

        val count = service.generateForMonth(LocalDate.of(2024, 6, 1))

        assertEquals(0, count)
    }

    @Test
    fun `handles mix of expired and active templates`() {
        val expired = createTemplate(recurrenceEnd = LocalDate.of(2024, 1, 31))
        val active = createTemplate()
        val referenceDate = LocalDate.of(2024, 6, 1)

        whenever(entryRepository.findByIsRecurringTrueAndParentEntryIsNull())
            .thenReturn(listOf(expired, active))
        whenever(
            entryRepository.existsByParentEntryIdAndDateBetween(
                active.id!!,
                LocalDate.of(2024, 6, 1),
                LocalDate.of(2024, 6, 30),
            ),
        ).thenReturn(false)
        whenever(entryRepository.save(any<FinancialEntry>())).thenAnswer { it.arguments[0] }

        val count = service.generateForMonth(referenceDate)

        assertEquals(1, count)
    }
}
