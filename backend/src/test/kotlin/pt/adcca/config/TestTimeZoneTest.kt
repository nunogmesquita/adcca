package pt.adcca.config

import java.time.LocalDate
import java.util.TimeZone
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

/** The tests run in Lisbon, as production does, so their "today" is the services' "today". */
class TestTimeZoneTest {

    @Test
    fun `tests run in the business time zone`() {
        assertEquals(BusinessTime.ZONE_ID, TimeZone.getDefault().toZoneId())
        assertEquals(LocalDate.now(), BusinessTime.today())
    }
}
