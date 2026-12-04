package pt.adcca

import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import pt.adcca.config.BusinessTime

/**
 * A clock stopped at noon in Lisbon on [today], for unit tests: the services read the date from it,
 * so a test gives the same answer on any day the build runs. Open, so Mockito can spy it into
 * `@InjectMocks` services.
 */
open class TestClock(val today: LocalDate = TODAY) : Clock() {
    private val instant: Instant = today.atTime(LocalTime.NOON).atZone(BusinessTime.ZONE_ID).toInstant()

    override fun getZone(): ZoneId = BusinessTime.ZONE_ID

    override fun withZone(zone: ZoneId): Clock = fixed(instant, zone)

    override fun instant(): Instant = instant

    companion object {
        /** A mid-month weekday in term time: no month end, holiday or July in the way. */
        val TODAY: LocalDate = LocalDate.of(2026, 10, 15)
    }
}
