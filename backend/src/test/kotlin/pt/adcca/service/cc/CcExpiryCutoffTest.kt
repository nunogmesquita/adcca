package pt.adcca.service.cc

import java.time.LocalDate
import java.time.MonthDay
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class CcExpiryCutoffTest {

    private val endOfJuly = MonthDay.of(7, 31)

    @Test
    fun `mid-season the cutoff is 60 days out`() {
        assertEquals(LocalDate.of(2026, 12, 13), CcExpiryService.cutoff(LocalDate.of(2026, 10, 14), endOfJuly))
    }

    @Test
    fun `near the season end the cutoff is the season end`() {
        assertEquals(LocalDate.of(2027, 7, 31), CcExpiryService.cutoff(LocalDate.of(2027, 6, 20), endOfJuly))
    }

    @Test
    fun `on the season end day the season end is still this year's`() {
        assertEquals(LocalDate.of(2027, 7, 31), CcExpiryService.nextSeasonEnd(LocalDate.of(2027, 7, 31), endOfJuly))
    }

    @Test
    fun `after the season end the next season end is next year`() {
        assertEquals(LocalDate.of(2028, 7, 31), CcExpiryService.nextSeasonEnd(LocalDate.of(2027, 8, 1), endOfJuly))
    }

    @Test
    fun `29 February season end falls back to 28 February in non-leap years`() {
        assertEquals(
            LocalDate.of(2027, 2, 28),
            CcExpiryService.nextSeasonEnd(LocalDate.of(2027, 1, 10), MonthDay.of(2, 29)),
        )
    }

    @Test
    fun `a CC valid until yesterday is expired and one valid until today is expiring`() {
        val today = LocalDate.of(2026, 10, 14)
        assertEquals(CcExpiryStatus.EXPIRED, CcExpiryService.statusOf(today.minusDays(1), today))
        assertEquals(CcExpiryStatus.EXPIRING, CcExpiryService.statusOf(today, today))
    }
}
