package pt.adcca.controller

import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import pt.adcca.TeamTestSupport
import pt.adcca.model.Athlete
import pt.adcca.model.Coach
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.Season
import pt.adcca.model.Team

/** The coach panel's own routes, over HTTP, as a coach with a team of two athletes (one cancelled). */
class CoachMyTeamsIT : TeamTestSupport() {

    private lateinit var team: Team
    private lateinit var enrolled: Athlete
    private lateinit var otherCoachTeam: Team

    @BeforeEach
    fun seed() {
        seasonRepository.saveAndFlush(Season(name = SEASON, isActive = true))
        val coach = coachRepository.save(Coach(name = "My Teams Coach").apply { cognitoSub = "my-teams-coach-sub" })
        val other = coachRepository.save(Coach(name = "Other Coach"))
        val activity = activity("INICIADOS")
        enrolled = enrol("Enrolled", activity)
        val cancelled = enrol("Cancelled", activity, EnrollmentStatus.CANCELLED)
        team = teamOf("Iniciados A", activity, coach, enrolled, cancelled)
        otherCoachTeam = teamOf("Iniciados B", activity("JUVENIS"), other)
    }

    @Test
    fun `my teams lists the coach's teams with the count of enrolled athletes only`() {
        mvc.get("/api/v1/admin/coaches/my-teams") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].name") { value("Iniciados A") }
            jsonPath("$[0].athleteCount") { value(1) }
        }
    }

    @Test
    fun `squad shows only enrolled athletes`() {
        mvc.get("/api/v1/admin/coaches/my-teams/${team.id}/squad") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].name") { value("Enrolled") }
        }
    }

    @Test
    fun `another coach's team of the same sport is read, never changed`() {
        mvc.get("/api/v1/admin/coaches/my-teams/${otherCoachTeam.id}/squad") { with(coachJwt) }
            .andExpect { status { isOk() } }
        mvc.get("/api/v1/admin/coaches/my-teams/${otherCoachTeam.id}/access") { with(coachJwt) }
            .andExpect { jsonPath("$.editable") { value(false) } }
        mvc.post("/api/v1/admin/coaches/my-teams/${otherCoachTeam.id}/competitions") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"name":"Liga"}"""
        }.andExpect {
            status { isForbidden() }
            jsonPath("$.detail") { value(pt.adcca.service.CoachTeamAccess.READ_ONLY) }
        }
    }

    @Test
    fun `a team of a sport the coach never had stays closed`() {
        val other = coachRepository.save(Coach(name = "Chess Coach"))
        val chess = teamOf("Xadrez", activity("XADREZ", sport = "Xadrez"), other)
        mvc.get("/api/v1/admin/coaches/my-teams/${chess.id}/squad") { with(coachJwt) }
            .andExpect { status { isForbidden() } }
        mvc.get("/api/v1/admin/coaches/my-teams/${chess.id}/access") { with(coachJwt) }
            .andExpect { status { isForbidden() } }
        mvc.get("/api/v1/admin/coaches/my-teams/others") { with(coachJwt) }.andExpect {
            jsonPath("$[*].name") { value(org.hamcrest.Matchers.not(org.hamcrest.Matchers.hasItem("Xadrez"))) }
        }
    }

    @Test
    fun `the other teams of the coach's sports are listed apart, by season`() {
        mvc.get("/api/v1/admin/coaches/my-teams/others") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].name") { value("Iniciados B") }
        }
        mvc.get("/api/v1/admin/coaches/my-teams/others?season=2025/2026") { with(coachJwt) }.andExpect {
            jsonPath("$.length()") { value(0) }
        }
    }

    @Test
    fun `the coach's own team is editable this season and read-only in a past one`() {
        val coach = coachRepository.findAll().first { it.cognitoSub == "my-teams-coach-sub" }
        val past = teamOf("Iniciados A", activity("INICIADOS", season = "2025/2026"), coach)
        mvc.get("/api/v1/admin/coaches/my-teams/${team.id}/access") { with(coachJwt) }
            .andExpect { jsonPath("$.editable") { value(true) } }
        mvc.get("/api/v1/admin/coaches/my-teams/${past.id}/access") { with(coachJwt) }
            .andExpect { jsonPath("$.editable") { value(false) } }
        mvc.post("/api/v1/admin/coaches/my-teams/${past.id}/competitions") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"name":"Liga"}"""
        }.andExpect { status { isForbidden() } }
    }

    @Test
    fun `a team keeps several competitions, in the order they were added`() {
        val path = "/api/v1/admin/coaches/my-teams/${team.id}/competitions"
        fun add(body: String) = mvc.post(path) {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = body
        }
        add("""{"name":"Distrital Iniciados","phase":"1.ª Série","resultsUrl":"https://resultados.fpf.pt/x","position":2}""")
            .andExpect {
                status { isCreated() }
                jsonPath("$.kind") { value("LEAGUE") }
                jsonPath("$.table.played") { value(0) }
            }
        add("""{"name":"Taça AF Braga","kind":"CUP","position":1}""").andExpect {
            status { isCreated() }
            jsonPath("$.position") { doesNotExist() }
            jsonPath("$.table") { doesNotExist() }
        }
        val phase = add("""{"name":"Distrital Iniciados","phase":"Fase de Campeão"}""")
            .andReturn().response.contentAsString.substringAfter("\"id\":\"").substringBefore("\"")

        mvc.get(path) { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$[*].phase") { value(org.hamcrest.Matchers.contains("1.ª Série", null, "Fase de Campeão")) }
            jsonPath("$[0].resultsUrl") { value("https://resultados.fpf.pt/x") }
        }
        mvc.put("$path/$phase") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"name":"Distrital Iniciados","phase":"Fase Final"}"""
        }.andExpect { jsonPath("$.phase") { value("Fase Final") } }
        mvc.delete("$path/$phase") { with(coachJwt) }.andExpect { status { isNoContent() } }
        mvc.get(path) { with(coachJwt) }.andExpect { jsonPath("$.length()") { value(2) } }
    }

    @Test
    fun `a competition needs a name, a safe link and a position of 1 or more`() {
        val path = "/api/v1/admin/coaches/my-teams/${team.id}/competitions"
        listOf(
            """{"name":" "}""",
            """{"name":"Liga","resultsUrl":"javascript:alert(1)"}""",
            """{"name":"Liga","position":0}""",
        ).forEach { body ->
            mvc.post(path) {
                with(coachJwt)
                contentType = MediaType.APPLICATION_JSON
                content = body
            }.andExpect { status { isBadRequest() } }
        }
    }
}
