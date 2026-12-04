package pt.adcca.controller

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.resttestclient.TestRestTemplate
import org.springframework.boot.resttestclient.autoconfigure.AutoConfigureTestRestTemplate
import org.springframework.boot.resttestclient.getForEntity
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.http.HttpStatus
import org.springframework.http.ProblemDetail
import pt.adcca.IntegrationTestBase

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureTestRestTemplate
class SpringBootActuatorIT : IntegrationTestBase() {
    @Autowired
    private lateinit var template: TestRestTemplate

    @Test
    fun `no authentication is required for base health endpoint`() {
        // When
        val response = template.getForEntity<String>("/actuator/health")

        // Then
        assertEquals(HttpStatus.OK, response.statusCode)
    }

    @Test
    fun `no authentication is required for health readiness endpoint`() {
        // When
        val response = template.getForEntity<String>("/actuator/health/readiness")

        // Then
        assertEquals(HttpStatus.OK, response.statusCode)
    }

    @Test
    fun `no authentication is required for health liveness endpoint`() {
        // When
        val response = template.getForEntity<String>("/actuator/health/liveness")

        // Then
        assertEquals(HttpStatus.OK, response.statusCode)
    }

    @Test
    fun `metrics endpoint is not reachable anonymously`() {
        // When
        val response = template.getForEntity<ProblemDetail>("/actuator/metrics")

        // Then: the prod chain answers an anonymous request with 401 via the auth entry point
        assertEquals(HttpStatus.UNAUTHORIZED, response.statusCode)
    }

    @Test
    fun `every response tells the browser to use https only, though it arrives over http`() {
        // Cloudflare ends TLS, so the app sees plain HTTP, as this test does.
        val response = template.getForEntity<String>("/actuator/health")

        assertEquals("max-age=31536000 ; includeSubDomains", response.headers.getFirst("Strict-Transport-Security"))
    }
}
