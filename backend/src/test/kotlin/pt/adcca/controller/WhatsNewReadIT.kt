package pt.adcca.controller

import java.util.UUID
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.web.servlet.MockHttpServletRequestDsl
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.put
import org.springframework.test.web.servlet.setup.DefaultMockMvcBuilder
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.web.context.WebApplicationContext
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ParentRepository
import pt.adcca.service.ParentVerificationTokenService

/** How far each account has read the "Novidades": its own, per portal, and never backwards. */
class WhatsNewReadIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var tokenService: ParentVerificationTokenService
    @Autowired private lateinit var parentRepository: ParentRepository

    private lateinit var mvc: MockMvc

    @BeforeEach
    fun buildMockMvc() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
    }

    @Test
    fun `an account that never read any answers 0, then the last one it read`() {
        val coach = signedIn("ROLE_COACH")

        expectLastRead("coach", 0, coach)
        markRead("coach", 4, coach)
        expectLastRead("coach", 4, coach)
    }

    @Test
    fun `reading never goes back, so an old tab can't mark a newer entry as unread`() {
        val coach = signedIn("ROLE_COACH")

        markRead("coach", 7, coach)
        markRead("coach", 5, coach)

        expectLastRead("coach", 7, coach)
    }

    @Test
    fun `an admin who also coaches reads each portal on its own`() {
        val both = signedIn("ROLE_ADMIN", "ROLE_COACH")

        markRead("admin", 3, both)

        expectLastRead("admin", 3, both)
        expectLastRead("coach", 0, both)
    }

    @Test
    fun `one account's reading does not touch another's`() {
        markRead("coach", 9, signedIn("ROLE_COACH"))

        expectLastRead("coach", 0, signedIn("ROLE_COACH"))
    }

    @Test
    fun `parents read by their own verification token, and without one are refused`() {
        val ana = parentToken()
        val rui = parentToken()

        markRead("parent", 2, ana)

        expectLastRead("parent", 2, ana)
        expectLastRead("parent", 0, rui)
        mvc.get("/api/v1/parent/whats-new/read").andExpect { status { isForbidden() } }
    }

    @Test
    fun `a number that is no entry's is refused`() {
        listOf(0, -1, 100_001).forEach { number ->
            mvc.put("/api/v1/coach/whats-new/read") {
                signedIn("ROLE_COACH")(this)
                contentType = MediaType.APPLICATION_JSON
                content = """{"lastEntry":$number}"""
            }.andExpect { status { isBadRequest() } }
        }
    }

    private fun expectLastRead(portal: String, expected: Int, who: MockHttpServletRequestDsl.() -> Unit) {
        mvc.get("/api/v1/$portal/whats-new/read") { who() }.andExpect {
            status { isOk() }
            jsonPath("$.lastEntry") { value(expected) }
        }
    }

    private fun markRead(portal: String, entry: Int, who: MockHttpServletRequestDsl.() -> Unit) {
        mvc.put("/api/v1/$portal/whats-new/read") {
            who()
            contentType = MediaType.APPLICATION_JSON
            content = """{"lastEntry":$entry}"""
        }.andExpect { status { isNoContent() } }
    }

    private fun signedIn(vararg roles: String): MockHttpServletRequestDsl.() -> Unit {
        val token = jwt().jwt { it.subject(UUID.randomUUID().toString()) }
            .authorities(roles.map { SimpleGrantedAuthority(it) })
        return { with(token) }
    }

    private fun parentToken(): MockHttpServletRequestDsl.() -> Unit {
        val parent = parentRepository.saveAndFlush(
            Parent(name = "EE", email = "novidades-${UUID.randomUUID()}@test.com", relation = ParentRelation.MAE),
        )
        val token = tokenService.issue(parent.email)
        return { header(ParentVerificationTokenService.HEADER, token) }
    }
}
