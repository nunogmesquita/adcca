package pt.adcca.controller

import java.math.BigDecimal
import java.time.Instant
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.setup.DefaultMockMvcBuilder
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.web.context.WebApplicationContext
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Coach
import pt.adcca.model.Season
import pt.adcca.model.SessionAttendance
import pt.adcca.model.Team
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.AttendanceStatus
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.GameDetailsRepository
import pt.adcca.model.GameDetails
import pt.adcca.model.enums.GameStatus
import pt.adcca.model.enums.HomeAway

/** The coach's own training sessions across their teams, over HTTP. */
class CoachSessionsIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var eventRepository: TeamEventRepository
    @Autowired private lateinit var attendanceRepository: SessionAttendanceRepository
    @Autowired private lateinit var gameDetailsRepository: GameDetailsRepository

    private lateinit var mvc: MockMvc
    private lateinit var mine: Team
    private lateinit var taken: TeamEvent

    private val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        seasonRepository.saveAndFlush(Season(name = SEASON).apply { isActive = true })
        val me = coachRepository.save(Coach(name = "Sessions Me").apply { cognitoSub = "coach-sessions-sub" })
        val other = coachRepository.save(Coach(name = "Sessions Other"))
        mine = teamOf("Xadrez A", me)
        val foreign = teamOf("Ginástica A", other)
        taken = training(mine, "2026-10-13T17:00:00Z", "2026-10-13T18:00:00Z")
        training(mine, "2026-10-14T17:00:00Z", "2026-10-14T18:00:00Z")
        training(mine, "2026-10-20T17:00:00Z", "2026-10-20T18:00:00Z")
        val game = eventRepository.saveAndFlush(
            TeamEvent(mine.id!!, TeamEventType.GAME, null, Instant.parse("2026-10-13T09:00:00Z"), Instant.parse("2026-10-13T10:00:00Z")),
        )
        gameDetailsRepository.saveAndFlush(GameDetails(game.id!!, HomeAway.AWAY, "GD Vilar"))
        val called = eventRepository.saveAndFlush(
            TeamEvent(mine.id!!, TeamEventType.GAME, null, Instant.parse("2026-10-14T09:00:00Z"), Instant.parse("2026-10-14T10:00:00Z")),
        )
        gameDetailsRepository.saveAndFlush(GameDetails(called.id!!, HomeAway.HOME, "Off").apply { status = GameStatus.CANCELLED })
        eventRepository.saveAndFlush(
            TeamEvent(mine.id!!, TeamEventType.MEETING_PARENTS, "Reunião", Instant.parse("2026-10-14T19:00:00Z"), Instant.parse("2026-10-14T20:00:00Z")),
        )
        training(foreign, "2026-10-13T17:00:00Z", "2026-10-13T18:00:00Z")
        attendanceRepository.saveAndFlush(SessionAttendance(eventId = taken.id!!, trialName = "Visita", status = AttendanceStatus.PRESENT))
    }

    @Test
    fun `lists every event of the coach's teams in the range, earliest first, and nothing of other teams`() {
        mvc.get("/api/v1/coach/me/sessions?from=2026-10-13&to=2026-10-14") { with(coachJwt) }.andExpect {
            status { isOk() }
            // The cancelled game is left out.
            jsonPath("$.length()") { value(4) }
            jsonPath("$[0].type") { value("GAME") }
            jsonPath("$[0].game.opponent") { value("GD Vilar") }
            jsonPath("$[0].game.homeAway") { value("AWAY") }
            jsonPath("$[0].game.callUpDone") { value(false) }
            jsonPath("$[1].type") { value("TRAINING") }
            jsonPath("$[1].teamName") { value("Xadrez A") }
            jsonPath("$[1].sport") { value("Xadrez") }
            jsonPath("$[1].attendanceTaken") { value(true) }
            jsonPath("$[2].attendanceTaken") { value(false) }
            jsonPath("$[3].type") { value("MEETING_PARENTS") }
            jsonPath("$[3].game") { value(org.hamcrest.Matchers.nullValue()) }
        }
    }

    @Test
    fun `a range of more than a month, or one that ends before it starts, is refused`() {
        mvc.get("/api/v1/coach/me/sessions?from=2026-10-01&to=2026-12-01") { with(coachJwt) }
            .andExpect { status { isBadRequest() } }
        mvc.get("/api/v1/coach/me/sessions?from=2026-10-14&to=2026-10-13") { with(coachJwt) }
            .andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a caller without a login is refused`() {
        mvc.get("/api/v1/coach/me/sessions?from=2026-10-13&to=2026-10-14").andExpect { status { isUnauthorized() } }
    }

    private fun teamOf(name: String, staff: Coach): Team {
        val activity = activityRepository.save(
            Activity(
                sport = if (name.startsWith("Xadrez")) "Xadrez" else "Ginástica",
                level = name,
                season = SEASON,
                price = BigDecimal("30.00"),
                location = "Sala",
                program = "Regular",
            ),
        )
        return teamRepository.saveAndFlush(Team(name = name, activity = activity).apply { coaches.add(staff) })
    }

    private fun training(of: Team, start: String, end: String): TeamEvent =
        eventRepository.saveAndFlush(TeamEvent(of.id!!, TeamEventType.TRAINING, null, Instant.parse(start), Instant.parse(end)))

    private companion object {
        const val SEASON = "2026/2027"
    }
}
