package pt.adcca

import org.junit.jupiter.api.BeforeEach
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.context.annotation.Import
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.context.ActiveProfiles
import org.springframework.test.context.DynamicPropertyRegistry
import org.springframework.test.context.DynamicPropertySource
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.setup.DefaultMockMvcBuilder
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.web.context.WebApplicationContext
import org.testcontainers.containers.PostgreSQLContainer
import pt.adcca.config.TestSecurityConfiguration
import tools.jackson.module.kotlin.jacksonObjectMapper

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestSecurityConfiguration::class)
@ActiveProfiles("test")
abstract class IntegrationTestBase {

    @Autowired
    private lateinit var jdbcTemplate: JdbcTemplate

    @Autowired
    private lateinit var webContext: WebApplicationContext

    /** For tests about other roles: no user unless the request names one, where the injected MockMvc is an admin. */
    protected val mvc: MockMvc by lazy {
        MockMvcBuilders.webAppContextSetup(webContext).apply<DefaultMockMvcBuilder>(springSecurity()).build()
    }

    /** With Cognito off, a request with this comes from the first coach who has a Cognito sub. */
    protected val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))
    protected val adminJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_ADMIN"))

    companion object {
        /** Writes the requests and reads the answers. With the Kotlin module, `is...` fields keep the name requests use. */
        val objectMapper = jacksonObjectMapper()

        // Singleton container — shared across ALL integration tests
        @JvmStatic
        val postgres: PostgreSQLContainer<*> = PostgreSQLContainer("postgres:16-alpine").apply {
            start()
        }

        @DynamicPropertySource
        @JvmStatic
        fun configureProperties(registry: DynamicPropertyRegistry) {
            registry.add("spring.datasource.url", postgres::getJdbcUrl)
            registry.add("spring.datasource.username", postgres::getUsername)
            registry.add("spring.datasource.password", postgres::getPassword)
        }

        // Reference/seed tables populated by Flyway migrations. These are left intact so
        // FK references from test data continue to resolve.
        private val PRESERVED_TABLES = setOf(
            "flyway_schema_history",
            "sports",
            "locations",
            "programs",
            "equipment_kit_groups",
            "association_settings",
            // Catalog/default rows seeded by Flyway migration V1.
            "equipment_items",
            "financial_categories",
            // The club's standard test metrics, seeded by migration V38.
            "metric_definitions",
            "referencial_moments",
            "referencial_principles",
            "referencial_fundamentos",
            "referencial_principle_fundamentos",
            "referencial_actions",
        )

        // Seeded equipment_items reference documents, so a CASCADE TRUNCATE of documents would wipe
        // the catalog. A DELETE afterwards honours the ON DELETE SET NULL link instead.
        private const val DOCUMENTS_TABLE = "documents"

        // The settings row as the migrations seeded it, read before any test of this JVM could change it.
        private var seededSettings: String? = null
    }

    /**
     * Runs before every integration test (JUnit executes superclass @BeforeEach first).
     * Truncates all data tables in the shared container so each test starts from a clean
     * state, regardless of rows left behind by previously executed test classes. Using
     * a single CASCADE TRUNCATE avoids the fragile, FK-order-dependent deleteAll() chains
     * that each test used to maintain.
     */
    @BeforeEach
    fun cleanDatabase() {
        val tables = jdbcTemplate.queryForList(
            """
            SELECT tablename FROM pg_tables
            WHERE schemaname = 'public'
            """.trimIndent(),
            String::class.java,
        ).filter { it !in PRESERVED_TABLES && it != DOCUMENTS_TABLE }

        if (tables.isNotEmpty()) {
            val quoted = tables.joinToString(", ") { "\"$it\"" }
            jdbcTemplate.execute("TRUNCATE TABLE $quoted RESTART IDENTITY CASCADE")
        }
        jdbcTemplate.execute("DELETE FROM $DOCUMENTS_TABLE")
        // Metrics coaches added during a test go; the seeded ones stay.
        jdbcTemplate.execute("DELETE FROM metric_definitions WHERE builtin = FALSE")
        restoreSettings()
    }

    /** The settings row is preserved, so what a test changes in it has to be put back for the next one. */
    private fun restoreSettings() {
        val seeded = seededSettings
            ?: jdbcTemplate.queryForObject(
                "SELECT row_to_json(s)::text FROM association_settings s",
                String::class.java,
            )!!.also { seededSettings = it }
        jdbcTemplate.execute("DELETE FROM association_settings")
        jdbcTemplate.update(
            "INSERT INTO association_settings SELECT * FROM json_populate_record(NULL::association_settings, ?::json)",
            seeded,
        )
    }
}
