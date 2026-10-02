package pt.adcca

import io.swagger.v3.parser.OpenAPIV3Parser
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class OpenApiValidationTest {

    @Test
    fun `openapi spec is valid`() {
        val specPath = "../api/openapi.yaml"
        val result = OpenAPIV3Parser().readLocation(specPath, null, null)

        assertTrue(result.messages.isEmpty(), "OpenAPI validation errors:\n${result.messages.joinToString("\n")}")
    }
}
