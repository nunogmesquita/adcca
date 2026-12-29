package pt.adcca.controller

import java.time.Instant
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.put
import pt.adcca.TeamTestSupport
import pt.adcca.model.Athlete
import pt.adcca.model.Coach
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.TeamEventType

/** Trainings held with a plan, over HTTP, as a coach of the team. */
class AnalysisIT : TeamTestSupport() {

    private lateinit var team: Team
    private lateinit var young: Team
    private lateinit var ana: Athlete

    @BeforeEach
    fun seed() {
        seasonRepository.saveAndFlush(Season(name = SEASON, isActive = true))
        val me = coachRepository.save(Coach(name = "Analysis Me").apply { cognitoSub = "analysis-sub" })
        val activity = activity("INICIADOS")
        ana = enrol("Ana", activity)
        team = teamOf("Iniciados A", activity, me, ana)
        young = teamOf("Benjamins A", activity("BENJAMINS"), me)
    }

    @Test
    fun `counts the planned sessions already held`() {
        val past = training(Instant.now().minus(2, ChronoUnit.DAYS))
        val future = training(Instant.now().plus(2, ChronoUnit.DAYS))
        plan(past, """{"exercises":[{"content":{"name":"A","part":"MAIN"}}]}""")
        plan(future, """{"exercises":[{"content":{"name":"D","part":"MAIN"}}]}""")
        mvc.get("${base()}/trained") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.sessions") { value(1) }
        }
        val after = LocalDate.now().plusDays(1)
        mvc.get("${base()}/trained?from=$after") { with(coachJwt) }.andExpect {
            jsonPath("$.sessions") { value(0) }
        }
    }

    private fun send(url: String, body: String): ResultActionsDsl = mvc.put(url) {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    private fun plan(event: TeamEvent, body: String) =
        send("/api/v1/admin/coaches/my-teams/${team.id}/calendar/events/${event.id}/plan", body)
            .andExpect { status { isOk() } }

    private fun training(start: Instant) = eventRepository.saveAndFlush(
        TeamEvent(team.id!!, TeamEventType.TRAINING, startsAt = start, endsAt = start.plusSeconds(HOUR)),
    )

    private fun base(of: Team = team) = "/api/v1/admin/coaches/my-teams/${of.id}/analysis"

    private companion object {
        const val HOUR = 3600L
    }
}
