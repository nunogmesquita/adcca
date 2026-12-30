package pt.adcca.controller

import java.time.Instant
import java.time.temporal.ChronoUnit
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.http.MediaType
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.request.RequestPostProcessor
import org.springframework.test.web.servlet.put
import pt.adcca.TeamTestSupport
import pt.adcca.model.Athlete
import pt.adcca.model.Coach
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.TeamEventType

/** The Modelo 2 over HTTP: a season's form for Futsal players, a warning and never a block. */
class Modelo2IT : TeamTestSupport() {

    private lateinit var team: Team
    private lateinit var ana: Athlete

    @BeforeEach
    fun seed() {
        seasonRepository.saveAndFlush(Season(name = SEASON, isActive = true))
        val me = coachRepository.save(Coach(name = "M2 Me").apply { cognitoSub = "modelo2-sub" })
        val activity = activity("Iniciados")
        ana = enrol("Ana", activity)
        team = teamOf("Iniciados A", activity, me, ana)
    }

    private fun url(athlete: Athlete = ana) = "/api/v1/coach/athletes/${athlete.id}/modelo2"

    private fun save(status: String, jwt: RequestPostProcessor = coachJwt) = mvc.put(url()) {
        with(jwt)
        contentType = MediaType.APPLICATION_JSON
        content = """{"status":"$status"}"""
    }

    @Test
    fun `a Futsal player's is pending until handed in, on the squad and the call-up`() {
        val squad = "/api/v1/admin/coaches/my-teams/${team.id}/squad"
        mvc.get(squad) { with(coachJwt) }.andExpect { jsonPath("$[0].modelo2") { value("PENDING") } }
        mvc.get(url()) { with(coachJwt) }.andExpect {
            jsonPath("$.applies") { value(true) }
            jsonPath("$.status") { value("PENDING") }
        }
        save("DELIVERED").andExpect { jsonPath("$.status") { value("DELIVERED") } }
        mvc.get(squad) { with(coachJwt) }.andExpect { jsonPath("$[0].modelo2") { value("DELIVERED") } }

        val game = eventRepository.save(
            TeamEvent(
                team.id!!,
                TeamEventType.GAME,
                startsAt = Instant.now().plus(2, ChronoUnit.DAYS),
                endsAt = Instant.now().plus(2, ChronoUnit.DAYS).plus(1, ChronoUnit.HOURS),
            ),
        )
        mvc.get("/api/v1/admin/coaches/my-teams/${team.id}/calendar/events/${game.id}/call-up") { with(coachJwt) }
            .andExpect { jsonPath("$.players[0].modelo2") { value("DELIVERED") } }
    }

    @Test
    fun `the admin records it too, and it needs a state`() {
        save("DELIVERED", adminJwt).andExpect { jsonPath("$.status") { value("DELIVERED") } }
        mvc.put(url()) {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = "{}"
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `volleyball players hand in none`() {
        val volei = activity("Infantis", sport = "Voleibol")
        val rita = enrol("Rita", volei)
        val own = teamOf("Voleibol", volei, team.coaches.first(), rita)
        mvc.get("/api/v1/admin/coaches/my-teams/${own.id}/squad") { with(coachJwt) }.andExpect {
            jsonPath("$[0].modelo2") { value(org.hamcrest.Matchers.nullValue()) }
        }
        mvc.get(url(rita)) { with(coachJwt) }.andExpect { jsonPath("$.applies") { value(false) } }
    }
}
