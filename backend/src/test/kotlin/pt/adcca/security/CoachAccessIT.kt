package pt.adcca.security

import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import org.springframework.test.web.servlet.setup.DefaultMockMvcBuilder
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.web.context.WebApplicationContext
import pt.adcca.IntegrationTestBase

/**
 * A coach JWT may only reach the coach panel's routes. Uses its own MockMvc so the suite-wide
 * ADMIN default request doesn't apply.
 */
class CoachAccessIT : IntegrationTestBase() {

    @Autowired
    private lateinit var context: WebApplicationContext

    private lateinit var mvc: MockMvc

    private val coach = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))

    @BeforeEach
    fun buildMockMvc() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
    }

    @Test
    fun `coach cannot reach admin-only areas`() {
        listOf(
            "/api/v1/admin/colonias/editions",
            "/api/v1/admin/ferias-desportivas/editions",
            "/api/v1/admin/documents?entityType=ATHLETE&entityId=00000000-0000-0000-0000-000000000000",
            "/api/v1/admin/coaches",
            "/api/v1/admin/news",
            "/api/v1/admin/parents/search?query=ana",
            "/api/v1/admin/athletes/search?name=ana",
            "/api/v1/admin/invoices",
        ).forEach { path ->
            mvc.get(path) { with(coach) }.andExpect { status { isForbidden() } }
        }
    }

    @Test
    fun `coach cannot write through admin endpoints`() {
        mvc.post("/api/v1/admin/sports") {
            with(coach)
            contentType = MediaType.APPLICATION_JSON
            content = """{"name":"Coach Sport"}"""
        }.andExpect { status { isForbidden() } }

        mvc.put("/api/v1/admin/activities/00000000-0000-0000-0000-000000000000/whatsapp-link") {
            with(coach)
            contentType = MediaType.APPLICATION_JSON
            content = """{"whatsappGroupLink":null}"""
        }.andExpect { status { isForbidden() } }
    }

    @Test
    fun `coach can reach the coach panel read routes`() {
        mvc.get("/api/v1/admin/seasons") { with(coach) }.andExpect { status { isOk() } }
    }

    @Test
    fun `anonymous callers are refused on admin routes`() {
        mvc.get("/api/v1/admin/seasons").andExpect { status { isUnauthorized() } }
    }
}
