package pt.adcca.security

import java.util.UUID
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.DynamicTest
import org.junit.jupiter.api.TestFactory
import org.junit.jupiter.api.fail
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.beans.factory.annotation.Qualifier
import org.springframework.http.HttpMethod
import org.springframework.http.MediaType
import org.springframework.mock.web.MockHttpServletResponse
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request
import org.springframework.test.web.servlet.request.RequestPostProcessor
import org.springframework.test.web.servlet.setup.DefaultMockMvcBuilder
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.web.context.WebApplicationContext
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping
import pt.adcca.IntegrationTestBase
import pt.adcca.error.Messages

/**
 * Walks every registered endpoint and checks who the security layer lets through:
 *
 * - `/api/v1/admin` endpoints refuse anonymous callers (401) and coaches (403 from the security
 *   layer), unless listed in [COACH_ENDPOINTS];
 * - `/api/v1/coach` endpoints are for a signed-in coach or admin, never anonymous callers;
 * - every other endpoint must be listed in [PUBLIC_ENDPOINTS] and must not demand a login.
 *
 * A new endpoint that is not classified here fails the build, so its access level is a
 * deliberate decision rather than whatever the default happens to be.
 */
class AuthorizationMatrixIT : IntegrationTestBase() {

    @Autowired
    private lateinit var context: WebApplicationContext

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private lateinit var handlerMapping: RequestMappingHandlerMapping

    private lateinit var mvc: MockMvc

    private val admin = jwt().authorities(SimpleGrantedAuthority("ROLE_ADMIN"))
    private val coach = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))

    @BeforeEach
    fun buildMockMvc() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
    }

    @TestFactory
    fun `every endpoint has the expected access level`(): List<DynamicTest> {
        val endpoints = handlerMapping.handlerMethods.keys.flatMap { info ->
            val methods = info.methodsCondition.methods.ifEmpty { setOf(org.springframework.web.bind.annotation.RequestMethod.GET) }
            info.patternValues.flatMap { pattern -> methods.map { "${it.name} $pattern" } }
        }.filter { it.substringAfter(' ').startsWith("/api/") }.sorted()

        return endpoints.map { endpoint ->
            DynamicTest.dynamicTest(endpoint) { check(endpoint) }
        }
    }

    private fun check(endpoint: String) {
        val (method, pattern) = endpoint.split(' ', limit = 2)
        val path = pattern.replace(Regex("\\{[^}]+}"), UUID.randomUUID().toString())
        when {
            pattern.startsWith("/api/v1/admin") -> {
                assertStatus(endpoint, call(method, path, null), unauthenticated = true)
                if (endpoint in COACH_ENDPOINTS || COACH_PREFIXES.any { pattern.startsWith(it) }) {
                    assertNotRefusedBySecurity(endpoint, call(method, path, coach))
                } else {
                    assertRefusedBySecurity(endpoint, call(method, path, coach))
                }
                assertNotRefusedBySecurity(endpoint, call(method, path, admin))
            }
            pattern.startsWith("/api/v1/coach/") -> {
                // The coach's own routes: any signed-in coach or admin; the controller then
                // answers 403 NOT_A_COACH for an admin without a coach record.
                assertStatus(endpoint, call(method, path, null), unauthenticated = true)
                if (endpoint in ADMIN_ONLY_COACH_ENDPOINTS) {
                    assertRefusedBySecurity(endpoint, call(method, path, coach))
                } else {
                    assertNotRefusedBySecurity(endpoint, call(method, path, coach))
                }
                assertNotRefusedBySecurity(endpoint, call(method, path, admin))
            }
            endpoint in PUBLIC_ENDPOINTS -> {
                val response = call(method, path, null)
                if (response.status == UNAUTHORIZED) fail("$endpoint is public but demanded authentication")
            }
            else -> fail("$endpoint is not classified: add it to PUBLIC_ENDPOINTS or move it under /api/v1/admin")
        }
    }

    private fun call(method: String, path: String, auth: RequestPostProcessor?): MockHttpServletResponse {
        val builder: MockHttpServletRequestBuilder = request(HttpMethod.valueOf(method), path)
            .contentType(MediaType.APPLICATION_JSON)
            .content("{}")
        if (auth != null) builder.with(auth)
        return mvc.perform(builder).andReturn().response
    }

    private fun assertStatus(endpoint: String, response: MockHttpServletResponse, unauthenticated: Boolean) {
        if (unauthenticated && response.status != UNAUTHORIZED) {
            fail("$endpoint answered an anonymous call with ${response.status}, expected 401")
        }
    }

    private fun assertRefusedBySecurity(endpoint: String, response: MockHttpServletResponse) {
        if (!isSecurityRefusal(response)) {
            fail("$endpoint let a coach through (status ${response.status}); it should be ADMIN-only")
        }
    }

    private fun assertNotRefusedBySecurity(endpoint: String, response: MockHttpServletResponse) {
        if (response.status == UNAUTHORIZED || isSecurityRefusal(response)) {
            fail("$endpoint refused an allowed role (status ${response.status})")
        }
    }

    /** A 403 written by the security layer (URL rule or @PreAuthorize), not by business logic. */
    private fun isSecurityRefusal(response: MockHttpServletResponse) =
        response.status == FORBIDDEN && response.contentAsString.contains(Messages.AUTH_FORBIDDEN)

    private companion object {
        const val UNAUTHORIZED = 401
        const val FORBIDDEN = 403

        /** Admin routes the coach panel uses; their controllers scope results to the coach. */
        val COACH_ENDPOINTS = setOf(
            "GET /api/v1/admin/seasons",
            "GET /api/v1/admin/athletes",
            "GET /api/v1/admin/athletes/{id}",
            "GET /api/v1/admin/athletes/{id}/teams",
            "GET /api/v1/admin/parents",
            "GET /api/v1/admin/parents/{id}",
            "GET /api/v1/admin/activities",
            "GET /api/v1/admin/activities/{id}",
            "GET /api/v1/admin/activities/{id}/athletes",
            "GET /api/v1/admin/teams",
            "GET /api/v1/admin/teams/{id}",
        )
        val COACH_PREFIXES = listOf("/api/v1/admin/coaches/my-teams")

        /** Under /coach but rewriting what every team shares: the direção's call. */
        val ADMIN_ONLY_COACH_ENDPOINTS = setOf(
            "DELETE /api/v1/coach/opponent-clubs/{id}",
            "POST /api/v1/coach/opponent-clubs/{id}/merge",
        )

        /** Reachable without a login; parent self-service ones are gated by the OTP token in the controller. */
        val PUBLIC_ENDPOINTS = setOf(
            "GET /api/v1/activities",
            "GET /api/v1/activities/all",
            "GET /api/v1/colonias/editions",
            "GET /api/v1/enrollments/athletes/{id}/active-sports",
            "GET /api/v1/enrollments/athletes/{id}/renewal",
            "GET /api/v1/enrollments/my-athletes",
            // Parent portal: the emailed-code token is checked by ParentPortalAuth, not Spring Security.
            "GET /api/v1/parent/athletes",
            "GET /api/v1/parent/athletes/{id}",
            "GET /api/v1/parent/athletes/{id}/attendance",
            "GET /api/v1/parent/calendar",
            "GET /api/v1/parent/gallery",
            "GET /api/v1/parent/gallery/teams/{teamId}",
            "GET /api/v1/parent/gallery/teams/{teamId}/albums/{albumId}",
            "POST /api/v1/parent/gallery/teams/{teamId}/seen",
            "GET /api/v1/parent/camps",
            "GET /api/v1/parent/credits",
            "GET /api/v1/parent/whats-new/read",
            "PUT /api/v1/parent/whats-new/read",
            "GET /api/v1/parent/equipment-orders",
            "GET /api/v1/parent/invoices",
            "GET /api/v1/parent/invoices/{id}",
            "GET /api/v1/parent/invoices/{id}/payment-note.pdf",
            "GET /api/v1/parent/invoices/{id}/receipt.pdf",
            "GET /api/v1/parent/me",
            "GET /api/v1/parent/seasons",
            "GET /api/v1/equipment/items",
            "GET /api/v1/ferias-desportivas/editions",
            "GET /api/v1/ferias-desportivas/editions/all",
            "GET /api/v1/news",
            "GET /api/v1/news/{id}",
            "GET /api/v1/schedules-content",
            "GET /api/v1/seasons/active",
            "GET /api/v1/agenda",
            "GET /api/v1/webhooks/ifthenpay",
            // The Loja and the payment page: the unguessable token in the address is what gives access.
            "GET /api/v1/shop/articles",
            "GET /api/v1/shop/articles/{id}",
            "GET /api/v1/shop/orders/{token}",
            "POST /api/v1/shop/orders",
            "GET /api/v1/pay/{token}",
            "POST /api/v1/pay/{token}/mbway",
            "POST /api/v1/pay/{token}/multibanco",
            // Signed by ifthenpay, which the controller checks.
            "POST /api/v1/webhooks/ifthenpay/mbway/{orderId}",
            "POST /api/v1/client-errors",
            "POST /api/v1/csp-reports",
            "POST /api/v1/colonias/enrollments",
            "POST /api/v1/contact",
            "POST /api/v1/documents/public-upload-url",
            "POST /api/v1/documents/{id}/confirm",
            "DELETE /api/v1/documents/{id}",
            "GET /api/v1/documents/{id}/public-download-url",
            "POST /api/v1/enrollments",
            "POST /api/v1/enrollments/add-activity",
            "POST /api/v1/enrollments/athletes/match",
            "POST /api/v1/enrollments/athletes/{id}/change-preview",
            "POST /api/v1/enrollments/parent-cancel",
            "POST /api/v1/parent/athletes/{id}/documents/upload-url",
            "POST /api/v1/parent/athletes/{id}/documents/{documentId}/confirm",
            "POST /api/v1/parent/me/email-change-request",
            "POST /api/v1/parent/me/documents/upload-url",
            "POST /api/v1/parent/me/documents/{documentId}/confirm",
            "POST /api/v1/parent/session/refresh",
            "PUT /api/v1/parent/athletes/{id}",
            "PUT /api/v1/parent/athletes/{id}/consents",
            "PUT /api/v1/parent/me",
            "POST /api/v1/enrollments/renew",
            "POST /api/v1/enrollments/verify/confirm",
            "POST /api/v1/enrollments/verify/request",
            "POST /api/v1/equipment/orders",
            "POST /api/v1/ferias-desportivas/enrollments",
            "GET /api/v1/parent/camps/options",
            "POST /api/v1/parent/ferias-offers/{id}/answer",
            "DELETE /api/v1/parent/athletes/{id}/documents/{documentId}",
        )
    }
}
