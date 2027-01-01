package pt.adcca

import java.nio.file.Files
import java.nio.file.Path
import org.junit.jupiter.api.Test
import org.springframework.boot.test.context.TestConfiguration
import org.springframework.context.annotation.Bean
import org.springframework.core.Ordered
import org.springframework.core.annotation.Order
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.security.web.SecurityFilterChain
import org.springframework.test.context.TestPropertySource
import org.springframework.test.web.servlet.get

/**
 * Generates the OpenAPI spec from the controllers and writes it to target/openapi.json, the
 * contract to share with the frontend. The library that does it comes with the tests only: the app
 * neither has it nor serves the spec.
 */
@TestPropertySource(
    properties = [
        "springdoc.api-docs.enabled=true",
        // The API writes its JSON without Jackson's Kotlin module, so the spec has to name the fields without it.
        "spring.autoconfigure.exclude=org.springdoc.core.configuration.SpringDocJacksonKotlinModuleConfiguration",
    ],
)
class OpenApiSpecIT : IntegrationTestBase() {

    /** The app refuses every address it does not know, so this test opens the spec's for itself. */
    @TestConfiguration(proxyBeanMethods = false)
    class SpecAddress {

        @Bean
        @Order(Ordered.HIGHEST_PRECEDENCE)
        fun specFilterChain(http: HttpSecurity): SecurityFilterChain =
            http.securityMatcher("/v3/api-docs").authorizeHttpRequests { it.anyRequest().permitAll() }.build()
    }

    @Test
    fun `the generated spec covers the public and admin API`() {
        val spec = mvc.get("/v3/api-docs")
            .andExpect {
                status { isOk() }
                jsonPath("$.openapi") { exists() }
                jsonPath("$.paths['/api/v1/enrollments'].post") { exists() }
                jsonPath("$.paths['/api/v1/admin/athletes/search'].get") { exists() }
                jsonPath("$.components.schemas.SeasonResponse.properties.active") { exists() }
            }
            .andReturn().response.contentAsString

        Files.writeString(Path.of("target", "openapi.json"), spec)
    }
}
