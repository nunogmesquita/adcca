package pt.adcca

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.jdbc.core.JdbcTemplate

/** What one test changes must not reach the next one in the same database. */
class CleanDatabaseIT : IntegrationTestBase() {

    @Autowired private lateinit var jdbc: JdbcTemplate

    @Test
    fun `the settings a test changes are as they were for the next one`() {
        val before = settings()
        jdbc.update(
            "UPDATE association_settings SET sibling_discount = 15, multi_activity_discount = 20, " +
                "invoices_on_payment_page = TRUE",
        )

        cleanDatabase()

        assertEquals(before, settings())
    }

    private fun settings(): Map<String, Any?> = jdbc.queryForMap("SELECT * FROM association_settings")
}
