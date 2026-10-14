package pt.adcca.service.cc

import java.time.LocalDate
import java.time.MonthDay
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class CcExpiryCutoffTest {

    private val endOfJuly = MonthDay.of(7, 31)

    @Test
    fun `season end year comes from the season name`() {
        assertEquals(
            LocalDate.of(2027, 7, 31),
            CcExpiryService.seasonEndDate("2026/2027", endOfJuly, LocalDate.of(2026, 6, 10)),
        )
    }

    @Test
    fun `a season name without a year falls back to the next season end`() {
        assertEquals(
            LocalDate.of(2027, 7, 31),
            CcExpiryService.seasonEndDate("Época atual", endOfJuly, LocalDate.of(2026, 10, 14)),
        )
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
