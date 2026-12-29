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

/** The EMD over HTTP: a warning on the squad and the call-up, never a block. */
class EmdIT : TeamTestSupport() {

    private lateinit var team: Team
    private lateinit var ana: Athlete

    @BeforeEach
    fun seed() {
        seasonRepository.saveAndFlush(Season(name = SEASON, isActive = true))
        val me = coachRepository.save(Coach(name = "Emd Me").apply { cognitoSub = "emd-sub" })
        val activity = activity("Iniciados")
        ana = enrol("Ana", activity)
        team = teamOf("Iniciados A", activity, me, ana)
    }

    private fun url(athlete: Athlete = ana) = "/api/v1/coach/athletes/${athlete.id}/emd"

    private fun save(status: String, jwt: RequestPostProcessor = coachJwt) =
        mvc.put(url()) {
            with(jwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"status":"$status"}"""
        }

    private fun squad() = mvc.get("/api/v1/admin/coaches/my-teams/${team.id}/squad") { with(coachJwt) }

    @Test
    fun `an athlete with none is still to do this season`() {
        squad().andExpect { jsonPath("$[0].emd") { value("TODO") } }
        mvc.get(url()) { with(coachJwt) }.andExpect {
            jsonPath("$.applies") { value(true) }
            jsonPath("$.status") { value("TODO") }
            jsonPath("$.season") { value(SEASON) }
        }
    }

    @Test
    fun `the state is what was last saved`() {
        save("UNSIGNED").andExpect { jsonPath("$.status") { value("UNSIGNED") } }
        squad().andExpect { jsonPath("$[0].emd") { value("UNSIGNED") } }
        save("DONE").andExpect { jsonPath("$.status") { value("DONE") } }
        squad().andExpect { jsonPath("$[0].emd") { value("DONE") } }
    }

    @Test
    fun `a new season starts again as to do`() {
        save("DONE")
        seasonRepository.findAll().forEach {
            it.isActive = false
            seasonRepository.save(it)
        }
        seasonRepository.saveAndFlush(Season(name = "2027/2028", isActive = true))
        // Last season's squad is no longer the coach's to read: the admin checks.
        mvc.get(url()) { with(adminJwt) }.andExpect {
            jsonPath("$.status") { value("TODO") }
            jsonPath("$.season") { value("2027/2028") }
        }
    }

    @Test
    fun `a missing one warns on the call-up and does not block it`() {
        val game = eventRepository.save(
            TeamEvent(
                team.id!!,
                TeamEventType.GAME,
                startsAt = Instant.now().plus(2, ChronoUnit.DAYS),
                endsAt = Instant.now().plus(2, ChronoUnit.DAYS).plus(1, ChronoUnit.HOURS),
            ),
        )
        val path = "/api/v1/admin/coaches/my-teams/${team.id}/calendar/events/${game.id}/call-up"
        mvc.get(path) { with(coachJwt) }.andExpect { jsonPath("$.players[0].emd") { value("TODO") } }
        mvc.put(path) {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"maxPlayers":14,"players":[{"athleteId":"${ana.id}","guest":false}]}"""
        }.andExpect { status { isOk() } }
    }

    @Test
    fun `the admin records it too, and it needs a state`() {
        save("DONE", adminJwt).andExpect { jsonPath("$.status") { value("DONE") } }
        mvc.put(url()) {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = "{}"
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a coach cannot touch an athlete of another team`() {
        val other = enrol("Outra", activity("Juvenis"))
        mvc.put(url(other)) {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"status":"DONE"}"""
        }.andExpect { status { isForbidden() } }
    }

    @Test
    fun `volleyball players are asked for one too`() {
        val volei = activity("Infantis", sport = "Voleibol")
        val rita = enrol("Rita", volei)
        val own = teamOf("Voleibol", volei, team.coaches.first(), rita)
        mvc.get("/api/v1/admin/coaches/my-teams/${own.id}/squad") { with(coachJwt) }.andExpect {
            jsonPath("$[0].emd") { value("TODO") }
        }
        mvc.get(url(rita)) { with(coachJwt) }.andExpect { jsonPath("$.applies") { value(true) } }
    }

    @Test
    fun `other sports are not asked for one`() {
        val chess = activity("Iniciação", sport = "Xadrez")
        val rita = enrol("Rita", chess)
        val own = teamOf("Xadrez", chess, team.coaches.first(), rita)
        mvc.get("/api/v1/admin/coaches/my-teams/${own.id}/squad") { with(coachJwt) }.andExpect {
            jsonPath("$[0].emd") { value(org.hamcrest.Matchers.nullValue()) }
        }
        mvc.get(url(rita)) { with(coachJwt) }.andExpect { jsonPath("$.applies") { value(false) } }
    }
}
