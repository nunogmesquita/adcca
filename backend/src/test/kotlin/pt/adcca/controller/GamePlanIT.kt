package pt.adcca.controller

import java.math.BigDecimal
import java.time.Instant
import java.time.temporal.ChronoUnit
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.put
import org.springframework.test.web.servlet.setup.DefaultMockMvcBuilder
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.web.context.WebApplicationContext
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Coach
import pt.adcca.model.DiagramFrame
import pt.adcca.model.TacticalMove
import pt.adcca.model.Team
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.TacticalMoveRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository

/** A game's plan over HTTP: it follows the library until kickoff, and keeps its own copy after. */
class GamePlanIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var eventRepository: TeamEventRepository
    @Autowired private lateinit var moveRepository: TacticalMoveRepository

    private lateinit var mvc: MockMvc
    private lateinit var team: Team
    private lateinit var other: Team
    private lateinit var move: TacticalMove

    private val coachJwt = jwt().jwt { it.subject("gameplan-sub") }.authorities(SimpleGrantedAuthority("ROLE_COACH"))

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        coachRepository.findAll().forEach {
            it.cognitoSub = null
            coachRepository.save(it)
        }
        val me = coachRepository.save(Coach(name = "Plano Me").apply { cognitoSub = "gameplan-sub" })
        team = teamOf("Iniciados A", me)
        other = teamOf("Juvenis A", coachRepository.save(Coach(name = "Plano Other")))
        move = moveRepository.save(
            TacticalMove("Canto 1", "ESQUEMAS_TATICOS", frames = listOf(DiagramFrame()), createdBy = me.id),
        )
    }

    @Test
    fun `before kickoff the plan follows the library`() {
        val game = game(team, Instant.now().plus(2, ChronoUnit.DAYS))
        save(game, null).andExpect {
            status { isOk() }
            jsonPath("$.kickedOff") { value(false) }
            jsonPath("$.opponentNote") { value("Pressionam alto.") }
            jsonPath("$.moves[0].note") { value("Sinal: mão na cabeça") }
        }
        rename("Canto curto")
        mvc.get(base(game)) { with(coachJwt) }.andExpect { jsonPath("$.moves[0].move.title") { value("Canto curto") } }
    }

    @Test
    fun `from kickoff the plan keeps the move as it was`() {
        val game = game(team, Instant.now().minus(10, ChronoUnit.MINUTES))
        save(game, null).andExpect {
            jsonPath("$.kickedOff") { value(true) }
            jsonPath("$.moves[0].move.title") { value("Canto 1") }
        }
        rename("Canto curto")
        mvc.get(base(game)) { with(coachJwt) }.andExpect {
            jsonPath("$.moves[0].move.title") { value("Canto 1") }
            jsonPath("$.moves[0].move.id") { value(move.id.toString()) }
        }
    }

    @Test
    fun `refuses a stale save, unknown moves, other teams and events that are not games`() {
        val game = game(team, Instant.now().plus(1, ChronoUnit.DAYS))
        mvc.get(base(game)) { with(coachJwt) }.andExpect { jsonPath("$.exists") { value(false) } }
        save(game, null).andExpect { status { isOk() } }
        save(game, null, note = "Outra").andExpect { status { isConflict() } }
        save(game, 0, moveId = "00000000-0000-0000-0000-000000000000").andExpect { status { isBadRequest() } }
        // Another coach's futsal game plan is read, never changed.
        val theirs = game(other, Instant.now())
        mvc.get(base(theirs)) { with(coachJwt) }.andExpect { status { isOk() } }
        save(theirs, null).andExpect { status { isForbidden() } }
        val training = eventRepository.saveAndFlush(
            TeamEvent(
                team.id!!,
                TeamEventType.TRAINING,
                startsAt = Instant.now(),
                endsAt = Instant.now().plus(1, ChronoUnit.HOURS),
            ),
        )
        mvc.get("/api/v1/admin/coaches/my-teams/${team.id}/calendar/events/${training.id}/game-plan") { with(coachJwt) }
            .andExpect { status { isNotFound() } }
    }

    private fun rename(title: String) {
        moveRepository.findById(move.id!!).get().also {
            it.title = title
            moveRepository.saveAndFlush(it)
        }
    }

    private fun save(
        game: TeamEvent,
        version: Long?,
        note: String = "Pressionam alto.",
        moveId: String = move.id.toString(),
    ): ResultActionsDsl = mvc.put(base(game)) {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = """{"version":${version ?: "null"},"opponentNote":"$note",
            "moves":[{"moveId":"$moveId","note":"Sinal: mão na cabeça"}]}"""
    }

    private fun base(game: TeamEvent) = "/api/v1/admin/coaches/my-teams/${game.teamId}/calendar/events/${game.id}/game-plan"

    private fun game(of: Team, startsAt: Instant): TeamEvent = eventRepository.saveAndFlush(
        TeamEvent(of.id!!, TeamEventType.GAME, startsAt = startsAt, endsAt = startsAt.plus(1, ChronoUnit.HOURS)),
    )

    private fun teamOf(name: String, coach: Coach): Team {
        val activity = activityRepository.save(
            Activity(
                sport = "Futsal",
                level = "INICIADOS",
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
