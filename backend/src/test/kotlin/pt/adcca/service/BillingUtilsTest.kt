package pt.adcca.service

import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class BillingUtilsTest {

    @Test
    fun `calculateBillingMonth formats date as yyyy-MM`() {
        assertEquals("2026-07", BillingUtils.calculateBillingMonth(LocalDate.of(2026, 7, 20)))
        assertEquals("2025-01", BillingUtils.calculateBillingMonth(LocalDate.of(2025, 1, 1)))
        assertEquals("2024-12", BillingUtils.calculateBillingMonth(LocalDate.of(2024, 12, 31)))
    }
}
