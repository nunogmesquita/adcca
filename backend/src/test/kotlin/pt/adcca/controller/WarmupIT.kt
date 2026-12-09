package pt.adcca.controller

import java.math.BigDecimal
import java.time.Instant
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActionsDsl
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
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository

/** A team's warm-up over HTTP, as a coach of that team. */
class WarmupIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var eventRepository: TeamEventRepository

    private lateinit var mvc: MockMvc
    private lateinit var team: Team
    private lateinit var young: Team
    private lateinit var game: TeamEvent

    private val coachJwt = jwt().jwt { it.subject("warmup-sub") }
        .authorities(SimpleGrantedAuthority("ROLE_COACH"))
    private val block = """{"title":"Ativar","minutes":5,"joined":false}"""

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        seasonRepository.saveAndFlush(Season(name = "2026/2027").apply { isActive = true })
        val me = coachRepository.save(Coach(name = "Warm Me").apply { cognitoSub = "warmup-sub" })
        team = teamOf("Iniciados A", "INICIADOS", me)
        young = teamOf("Benjamins A", "BENJAMINS", me)
        game = eventRepository.saveAndFlush(
            TeamEvent(
                team.id!!,
                TeamEventType.GAME,
                startsAt = Instant.parse("2026-11-07T11:00:00Z"),
                endsAt = Instant.parse("2026-11-07T12:00:00Z"),
            ),
        )
    }

    @Test
    fun `a team starts from the warm-up of its age`() {
        mvc.get(base(team)) { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.exists") { value(false) }
            jsonPath("$.content.field[0].title") { value("Ativar") }
            jsonPath("$.content.goalkeeper.length()") { value(6) }
        }
        mvc.get(base(young)) { with(coachJwt) }.andExpect {
            jsonPath("$.content.field[1].title") { value("11+ Kids") }
        }
    }

    @Test
    fun `saves the team's warm-up and refuses a stale save`() {
        save(base(team), """{"field":[$block],"goalkeeper":[]}""").andExpect {
            status { isOk() }
            jsonPath("$.exists") { value(true) }
            jsonPath("$.version") { value(0) }
        }
        save(base(team), """{"version":0,"field":[$block,$block]}""").andExpect { status { isOk() } }
        save(base(team), """{"version":0,"field":[]}""").andExpect { status { isConflict() } }
    }

    @Test
    fun `imports another team's warm-up, replacing the team's but not a game's own`() {
        val other = """{"title":"Do outro","minutes":4,"joined":true}"""
        save(base(young), """{"field":[$other],"goalkeeper":[$other]}""").andExpect { status { isOk() } }
        save(base(team), """{"field":[$block]}""").andExpect { status { isOk() } }
        save("${base(team)}?eventId=${game.id}", """{"field":[$block,$block]}""").andExpect { status { isOk() } }

        mvc.get("${base(team)}/sources") { with(coachJwt) }.andExpect {
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].teamName") { value("Benjamins A") }
            jsonPath("$[0].level") { value("BENJAMINS") }
        }
        mvc.post("${base(team)}/copy?from=${young.id}") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.content.field[0].title") { value("Do outro") }
            jsonPath("$.content.goalkeeper[0].joined") { value(true) }
        }
        mvc.get("${base(team)}?eventId=${game.id}") { with(coachJwt) }.andExpect {
            jsonPath("$.content.field.length()") { value(2) }
        }
    }

    @Test
    fun `importing from a team with no warm-up of its own is not found`() {
        mvc.post("${base(team)}/copy?from=${young.id}") { with(coachJwt) }.andExpect { status { isNotFound() } }
    }

    @Test
    fun `refuses a block with no name or too long`() {
        save(base(team), """{"field":[{"title":" ","minutes":5}]}""").andExpect { status { isBadRequest() } }
        save(base(team), """{"field":[{"title":"X","minutes":31}]}""").andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a game can have its own version and go back to the team's`() {
        save(base(team), """{"field":[$block]}""").andExpect { status { isOk() } }
        val url = "${base(team)}?eventId=${game.id}"
        mvc.get(url) { with(coachJwt) }.andExpect {
            jsonPath("$.override") { value(false) }
            jsonPath("$.version") { doesNotExist() }
            jsonPath("$.content.field.length()") { value(1) }
        }
        save(url, """{"field":[$block,$block]}""").andExpect { jsonPath("$.override") { value(true) } }
        mvc.get(base(team)) { with(coachJwt) }.andExpect { jsonPath("$.content.field.length()") { value(1) } }
        mvc.delete("${base(team)}/override?eventId=${game.id}") { with(coachJwt) }
            .andExpect { status { isNoContent() } }
        mvc.get(url) { with(coachJwt) }.andExpect { jsonPath("$.override") { value(false) } }
    }

    private fun save(url: String, body: String): ResultActionsDsl = mvc.put(url) {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    private fun base(of: Team) = "/api/v1/admin/coaches/my-teams/${of.id}/warmup"

    private fun teamOf(name: String, level: String, coach: Coach): Team {
        val activity = activityRepository.save(
            Activity(
                sport = "Futsal",
                level = level,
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
