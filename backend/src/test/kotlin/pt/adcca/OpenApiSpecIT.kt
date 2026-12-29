package pt.adcca

import java.nio.file.Files
import java.nio.file.Path
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.test.context.TestPropertySource
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get

/**
 * Generates the OpenAPI spec from the controllers and writes it to target/openapi.json, the
 * contract to share with the frontend. It replaces the hand-written api/openapi.yaml, which had
 * drifted from the code.
 */
@TestPropertySource(properties = ["springdoc.api-docs.enabled=true"])
class OpenApiSpecIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Test
    fun `the generated spec covers the public and admin API`() {
        val spec = mockMvc.get("/v3/api-docs")
            .andExpect {
                status { isOk() }
                jsonPath("$.openapi") { exists() }
                jsonPath("$.paths['/api/v1/enrollments'].post") { exists() }
                jsonPath("$.paths['/api/v1/admin/athletes/search'].get") { exists() }
            }
            .andReturn().response.contentAsString

        Files.writeString(Path.of("target", "openapi.json"), spec)
    }

    @Test
    fun `only admins can read the spec`() {
        mvc.get("/v3/api-docs").andExpect { status { isUnauthorized() } }
        mvc.get("/v3/api-docs") {
            with(jwt().authorities(SimpleGrantedAuthority("ROLE_COACH")))
        }.andExpect { status { isForbidden() } }
    }
}
