package pt.adcca.controller

import java.math.BigDecimal
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import org.springframework.test.web.servlet.setup.DefaultMockMvcBuilder
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.web.context.WebApplicationContext
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Coach
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamRepository

/** A team's season plan and blocks over HTTP, as a coach of that team. */
class SeasonPlanIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var teamRepository: TeamRepository

    private lateinit var mvc: MockMvc
    private lateinit var team: Team
    private lateinit var foreign: Team

    private val coachJwt = jwt().jwt { it.subject("season-plan-sub") }
        .authorities(SimpleGrantedAuthority("ROLE_COACH"))

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        seasonRepository.saveAndFlush(Season(name = "2026/2027").apply { isActive = true })
        val me = coachRepository.save(Coach(name = "Plan Me").apply { cognitoSub = "season-plan-sub" })
        team = teamOf("Iniciados A", me)
        foreign = teamOf("Juvenis", coachRepository.save(Coach(name = "Plan Other")))
    }

    @Test
    fun `saves the competitive period and objectives`() {
        send(
            put = base(team),
            body = """{"competitiveStart":"2026-10-03","competitiveEnd":"2027-05-29","objectives":" Subir de nível "}""",
        ).andExpect {
            status { isOk() }
            jsonPath("$.competitiveStart") { value("2026-10-03") }
            jsonPath("$.objectives") { value("Subir de nível") }
        }
    }

    @Test
    fun `refuses a period with one end`() {
        send(put = base(team), body = """{"competitiveStart":"2026-10-03"}""")
            .andExpect { status { isBadRequest() } }
    }

    @Test
    fun `creates, changes and removes a block`() {
        val created = mvc.post("${base(team)}/blocks") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = block("Contenção", "2026-09-07", "2026-10-04")
        }.andExpect { status { isCreated() } }.andReturn().response.contentAsString
        val id = Regex("\"id\":\"([^\"]+)\"").find(created)!!.groupValues[1]

        send(put = "${base(team)}/blocks/$id", body = block("Progressão", "2026-09-07", "2026-10-11"))
            .andExpect {
                status { isOk() }
                jsonPath("$.name") { value("Progressão") }
                jsonPath("$.endsOn") { value("2026-10-11") }
            }
        mvc.get(base(team)) { with(coachJwt) }.andExpect { jsonPath("$.blocks.length()") { value(1) } }
        mvc.delete("${base(team)}/blocks/$id") { with(coachJwt) }.andExpect { status { isNoContent() } }
        mvc.get(base(team)) { with(coachJwt) }.andExpect { jsonPath("$.blocks.length()") { value(0) } }
    }

    @Test
    fun `refuses blocks that overlap, and princípios outside the Referencial`() {
        mvc.post("${base(team)}/blocks") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = block("Contenção", "2026-09-07", "2026-10-04")
        }.andExpect { status { isCreated() } }
        mvc.post("${base(team)}/blocks") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = block("Progressão", "2026-10-04", "2026-10-18")
        }.andExpect { status { isBadRequest() } }
        mvc.post("${base(team)}/blocks") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"name":"X","startsOn":"2026-11-01","endsOn":"2026-11-08","principles":["NOPE"]}"""
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `another team's plan stays closed`() {
        mvc.get(base(foreign)) { with(coachJwt) }.andExpect { status { isForbidden() } }
    }

    private fun send(put: String, body: String) = mvc.put(put) {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    private fun block(name: String, start: String, end: String) =
        """{"name":"$name","startsOn":"$start","endsOn":"$end"}"""

    private fun base(team: Team) = "/api/v1/admin/coaches/my-teams/${team.id}/plan"

    private fun teamOf(name: String, coach: Coach): Team {
        val activity = activityRepository.save(
            Activity(
                sport = "Futsal",
                level = name.uppercase(),
                season = "2026/2027",
                price = BigDecimal("30.00"),
                location = "Pavilhão",
                program = "Regular",
            ),
        )
        val newTeam = Team(name = name, activity = activity)
        newTeam.coaches.add(coach)
        return teamRepository.saveAndFlush(newTeam)
    }
}
