package pt.adcca.repository

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Coach
import pt.adcca.model.FinancialCategory
import pt.adcca.model.FinancialEntry
import pt.adcca.model.enums.FinancialCategoryType
import java.math.BigDecimal
import java.time.LocalDate

class CoachPaymentRepositoryIT : IntegrationTestBase() {

    @Autowired
    private lateinit var coachRepository: CoachRepository

    @Autowired
    private lateinit var categoryRepository: FinancialCategoryRepository

    @Autowired
    private lateinit var entryRepository: FinancialEntryRepository

    @Test
    fun `Honorarios default category is seeded`() {
        val category = categoryRepository.findById(FinancialCategory.HONORARIOS_CATEGORY_ID)
        assertTrue(category.isPresent)
        assertEquals("Honorários", category.get().name)
        assertEquals(FinancialCategoryType.COST, category.get().type)
    }

    @Test
    fun `financial entry can be linked to a coach and read back`() {
        val coach = coachRepository.save(Coach(name = "Coach ${System.nanoTime()}"))
        val category = categoryRepository.findById(FinancialCategory.HONORARIOS_CATEGORY_ID).get()

        val saved = entryRepository.save(
            FinancialEntry(
                category = category,
                description = "Honorários mensais",
                amount = BigDecimal("300.00"),
                date = LocalDate.of(2026, 1, 1),
                coach = coach,
            ),
        )

        val reloaded = entryRepository.findById(saved.id!!).get()
        assertNotNull(reloaded.coach)
        assertEquals(coach.id, reloaded.coach?.id)
    }

    @Test
    fun `findByCoachIdOrderByDateDesc returns coach entries newest first`() {
        val coach = coachRepository.save(Coach(name = "Coach ${System.nanoTime()}"))
        val category = categoryRepository.findById(FinancialCategory.HONORARIOS_CATEGORY_ID).get()

        entryRepository.save(
            FinancialEntry(
                category = category,
                description = "Older",
                amount = BigDecimal("100.00"),
                date = LocalDate.of(2026, 1, 1),
                coach = coach,
            ),
        )
        entryRepository.save(
            FinancialEntry(
                category = category,
                description = "Newer",
                amount = BigDecimal("100.00"),
                date = LocalDate.of(2026, 3, 1),
                coach = coach,
            ),
        )

        val result = entryRepository.findByCoachIdOrderByDateDesc(coach.id!!)
        assertEquals(2, result.size)
        assertEquals("Newer", result[0].description)
        assertEquals("Older", result[1].description)
    }

    @Test
    fun `findByCoachIdAndIsRecurringTrueAndParentEntryIsNull returns only the template`() {
        val coach = coachRepository.save(Coach(name = "Coach ${System.nanoTime()}"))
        val category = categoryRepository.findById(FinancialCategory.HONORARIOS_CATEGORY_ID).get()

        val template = entryRepository.save(
            FinancialEntry(
                category = category,
                description = "Template",
                amount = BigDecimal("300.00"),
                date = LocalDate.of(2026, 1, 1),
                isRecurring = true,
                coach = coach,
            ),
        )
        // generated child (recurring=false, parent=template)
        entryRepository.save(
            FinancialEntry(
                category = category,
                description = "Generated",
                amount = BigDecimal("300.00"),
                date = LocalDate.of(2026, 2, 1),
                parentEntry = template,
                coach = coach,
            ),
        )
        // one-off extra
        entryRepository.save(
            FinancialEntry(
                category = category,
                description = "Extra",
                amount = BigDecimal("50.00"),
                date = LocalDate.of(2026, 2, 10),
                coach = coach,
            ),
        )

        val found = entryRepository.findByCoachIdAndIsRecurringTrueAndParentEntryIsNull(coach.id!!)
        assertNotNull(found)
        assertEquals(template.id, found?.id)
    }

    @Test
    fun `no template returns null`() {
        val coach = coachRepository.save(Coach(name = "Coach ${System.nanoTime()}"))
        assertNull(entryRepository.findByCoachIdAndIsRecurringTrueAndParentEntryIsNull(coach.id!!))
    }
}
