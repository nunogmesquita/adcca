package pt.adcca.service

import java.math.BigDecimal
import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import java.time.YearMonth
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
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
import pt.adcca.error.NotFoundException
import pt.adcca.model.Coach
import pt.adcca.model.FinancialCategory
import pt.adcca.model.FinancialEntry
import pt.adcca.model.enums.FinancialCategoryType
import pt.adcca.model.enums.FinancialSystemKey
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.FinancialCategoryRepository
import pt.adcca.repository.FinancialEntryRepository

@ExtendWith(MockitoExtension::class)
class CoachPaymentServiceTest {

    @Spy
    private var clock: Clock = TestClock()

    @InjectMocks
    private lateinit var service: CoachPaymentService

    @Mock
    private lateinit var entryRepository: FinancialEntryRepository

    @Mock
    private lateinit var categoryRepository: FinancialCategoryRepository

    @Mock
    private lateinit var coachRepository: CoachRepository

    @Mock
    private lateinit var financialEntryService: FinancialEntryService

    private fun honorarios(): FinancialCategory {
        val c = FinancialCategory(name = "Honorários", type = FinancialCategoryType.COST, systemKey = FinancialSystemKey.HONORARIOS)
        c.id = UUID.randomUUID()
        c.createdAt = Instant.now()
        return c
    }

    private fun coach(monthly: BigDecimal? = null): Coach {
        val c = Coach(name = "Coach A", monthlyPayment = monthly)
        c.id = UUID.randomUUID()
        c.createdAt = Instant.now()
        return c
    }

    private fun entry(
        coach: Coach,
        isRecurring: Boolean = false,
        parent: FinancialEntry? = null,
    ): FinancialEntry {
        val e = FinancialEntry(
            category = honorarios(),
            description = "P",
            amount = BigDecimal("300.00"),
            date = LocalDate.of(2026, 2, 1),
            isRecurring = isRecurring,
            parentEntry = parent,
            coach = coach,
        )
        e.id = UUID.randomUUID()
        e.createdAt = Instant.now()
        return e
    }

    @Test
    fun `create one-off extra payment`() {
        val c = coach()
        whenever(coachRepository.findById(c.id!!)).thenReturn(Optional.of(c))
        whenever(categoryRepository.findBySystemKey(FinancialSystemKey.HONORARIOS)).thenReturn(honorarios())
        whenever(entryRepository.save(any<FinancialEntry>())).thenAnswer { it.arguments[0] }

        val result = service.create(
            coachId = c.id!!,
            description = "Horas extra",
            amount = BigDecimal("50.00"),
            date = LocalDate.of(2026, 2, 10),
            isRecurring = false,
            recurrenceEnd = null,
        )

        assertEquals("Horas extra", result.description)
        assertEquals(c.id, result.coach?.id)
        assertEquals(FinancialSystemKey.HONORARIOS, result.category.systemKey)
        assertTrue(!result.isRecurring)
    }

    @Test
    fun `create throws when coach unknown`() {
        val id = UUID.randomUUID()
        whenever(coachRepository.findById(id)).thenReturn(Optional.empty())
        assertThrows(NotFoundException::class.java) {
            service.create(id, "x", BigDecimal("1.00"), TestClock.TODAY, false, null)
        }
    }

    @Test
    fun `update guards payment belongs to coach`() {
        val c = coach()
        val other = coach()
        val e = entry(other)
        whenever(entryRepository.findById(e.id!!)).thenReturn(Optional.of(e))

        assertThrows(NotFoundException::class.java) {
            service.update(c.id!!, e.id!!, "new", BigDecimal("10.00"), TestClock.TODAY, null)
        }
    }

    @Test
    fun `update mutates fields`() {
        val c = coach()
        val e = entry(c)
        whenever(entryRepository.findById(e.id!!)).thenReturn(Optional.of(e))
        whenever(entryRepository.save(any<FinancialEntry>())).thenAnswer { it.arguments[0] }

        val result = service.update(
            c.id!!, e.id!!, "Meio mês", BigDecimal("150.00"), LocalDate.of(2026, 3, 1), null,
        )

        assertEquals("Meio mês", result.description)
        assertEquals(BigDecimal("150.00"), result.amount)
    }

    @Test
    fun `delete delegates to financialEntryService for cascade`() {
        val c = coach()
        val e = entry(c, isRecurring = true)
        whenever(entryRepository.findById(e.id!!)).thenReturn(Optional.of(e))

        service.delete(c.id!!, e.id!!)

        verify(financialEntryService).delete(e.id!!)
    }

    @Test
    fun `syncMonthlyTemplate creates template when monthly set and none exists`() {
        val c = coach(BigDecimal("300.00"))
        whenever(entryRepository.findByCoachIdAndIsRecurringTrueAndParentEntryIsNull(c.id!!)).thenReturn(null)
        whenever(categoryRepository.findBySystemKey(FinancialSystemKey.HONORARIOS)).thenReturn(honorarios())
        whenever(entryRepository.save(any<FinancialEntry>())).thenAnswer { it.arguments[0] }

        service.syncMonthlyTemplate(c)

        verify(entryRepository).save(any<FinancialEntry>())
    }

    @Test
    fun `syncMonthlyTemplate updates amount when template exists`() {
        val c = coach(BigDecimal("400.00"))
        val template = entry(c, isRecurring = true)
        whenever(entryRepository.findByCoachIdAndIsRecurringTrueAndParentEntryIsNull(c.id!!)).thenReturn(template)
        whenever(entryRepository.save(any<FinancialEntry>())).thenAnswer { it.arguments[0] }

        service.syncMonthlyTemplate(c)

        assertEquals(BigDecimal("400.00"), template.amount)
        assertNull(template.recurrenceEnd)
    }

    @Test
    fun `syncMonthlyTemplate stops generation when cleared`() {
        val c = coach(null)
        val template = entry(c, isRecurring = true)
        whenever(entryRepository.findByCoachIdAndIsRecurringTrueAndParentEntryIsNull(c.id!!)).thenReturn(template)
        whenever(entryRepository.save(any<FinancialEntry>())).thenAnswer { it.arguments[0] }

        service.syncMonthlyTemplate(c)

        assertEquals(YearMonth.from(TestClock.TODAY).atEndOfMonth(), template.recurrenceEnd)
    }

    @Test
    fun `syncMonthlyTemplate no-op when cleared and no template`() {
        val c = coach(null)
        whenever(entryRepository.findByCoachIdAndIsRecurringTrueAndParentEntryIsNull(c.id!!)).thenReturn(null)

        service.syncMonthlyTemplate(c)

        verify(entryRepository, never()).save(any<FinancialEntry>())
    }

    @Test
    fun `Should stop the monthly template, drop its future entries and keep the coach name on every entry`() {
        val coach = coach(monthly = BigDecimal("100.00"))
        coach.name = "Rui Costa"
        val template = entry(coach, isRecurring = true).apply { description = "Honorários mensais - Rui Costa" }
        val generated = entry(coach, parent = template).apply { description = "Honorários mensais - Rui Costa" }
        val oneOff = entry(coach).apply { description = "Prémio" }
        whenever(entryRepository.findByCoachIdOrderByDateDesc(coach.id!!)).thenReturn(listOf(generated, oneOff, template))

        service.closeForDeletion(coach)

        verify(entryRepository).deleteByParentEntryIdAndDateAfter(template.id!!, TestClock.TODAY)
        assertEquals(TestClock.TODAY, template.recurrenceEnd)
        assertEquals("Prémio (Rui Costa, treinador removido)", oneOff.description)
        assertEquals("Honorários mensais - Rui Costa (Rui Costa, treinador removido)", generated.description)
        assertNull(oneOff.coach)
        assertNull(template.coach)
        verify(entryRepository).saveAll(listOf(generated, oneOff, template))
    }

    @Test
    fun `Should not append the coach name twice`() {
        val coach = coach()
        val e = entry(coach).apply { description = "Prémio (Coach A, treinador removido)" }
        whenever(entryRepository.findByCoachIdOrderByDateDesc(coach.id!!)).thenReturn(listOf(e))

        service.closeForDeletion(coach)

        assertEquals("Prémio (Coach A, treinador removido)", e.description)
    }
}
