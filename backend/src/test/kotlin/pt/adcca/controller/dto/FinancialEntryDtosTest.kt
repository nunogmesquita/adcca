package pt.adcca.controller.dto

import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import pt.adcca.model.Coach
import pt.adcca.model.FinancialCategory
import pt.adcca.model.FinancialEntry
import pt.adcca.model.enums.FinancialCategoryType

class FinancialEntryDtosTest {

    private fun entry(coach: Coach?) = FinancialEntry(
        category = FinancialCategory(name = "Honorários", type = FinancialCategoryType.COST),
        description = "Mensalidade",
        amount = BigDecimal("150.00"),
        date = LocalDate.of(2024, 6, 1),
        coach = coach,
    )

    @Test
    fun `response names the coach of a coach payment`() {
        val coach = Coach(name = "Coach A")
        coach.id = UUID.randomUUID()

        assertEquals(coach.id.toString(), entry(coach).toResponse().coachId)
    }

    @Test
    fun `response has no coach for other entries`() {
        assertNull(entry(null).toResponse().coachId)
    }
}
