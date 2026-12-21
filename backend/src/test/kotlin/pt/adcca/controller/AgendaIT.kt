package pt.adcca.controller

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.setup.DefaultMockMvcBuilder
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.web.context.WebApplicationContext
import pt.adcca.IntegrationTestBase
import pt.adcca.controller.dto.GameState
import pt.adcca.model.Activity
import pt.adcca.model.Coach
import pt.adcca.model.GameDetails
import pt.adcca.model.GameEvent
import pt.adcca.model.GameRecordingLock
import pt.adcca.model.OpponentClub
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.GameEventType
import pt.adcca.model.enums.GameStatus
import pt.adcca.model.enums.HomeAway
import pt.adcca.model.enums.LiveState
import pt.adcca.model.enums.ResultSource
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.GameDetailsRepository
import pt.adcca.repository.GameEventRepository
import pt.adcca.repository.GameRecordingLockRepository
import pt.adcca.repository.OpponentClubRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.service.AdminGamesService
import pt.adcca.service.AgendaService

/**
 * The public agenda's weeks. Friday 13 November 2026 is "today"; Lisbon is on UTC in November, so
 * the instants below read as local times.
 */
class AgendaIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var agenda: AgendaService
    @Autowired private lateinit var adminGames: AdminGamesService
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var eventRepository: TeamEventRepository
    @Autowired private lateinit var detailsRepository: GameDetailsRepository
    @Autowired private lateinit var clubRepository: OpponentClubRepository
    @Autowired private lateinit var lockRepository: GameRecordingLockRepository
    @Autowired private lateinit var logRepository: GameEventRepository

    private lateinit var mvc: MockMvc
    private lateinit var futsal: Team
    private lateinit var volleyball: Team
    private lateinit var club: OpponentClub
    private lateinit var coach: Coach
    private val friday: Instant = Instant.parse("2026-11-13T10:00:00Z")

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        seasonRepository.saveAndFlush(Season(name = SEASON).apply { isActive = true })
        coach = coachRepository.save(Coach(name = "Agenda"))
        futsal = team("Infantis A", "Futsal", coach)
        volleyball = team("Iniciados", "Voleibol", coach)
        club = clubRepository.save(OpponentClub(name = "GD Fontelo", nameKey = "gd fontelo"))
    }

    @Test
    fun `on a Friday the agenda shows the rest of the week and last weekend's results`() {
        game(futsal, "2026-11-07T10:00:00Z", score = 4 to 2)
        game(volleyball, "2026-11-08T15:00:00Z")
        val next = game(futsal, "2026-11-14T10:00:00Z")
        game(volleyball, "2026-11-15T12:00:00Z", tbd = true)

        val result = agenda.agenda(null, null, friday)

        assertEquals(LocalDate.of(2026, 11, 9), result.weekStart)
        assertEquals(2, result.upcoming.size)
        assertNull(result.upcomingFrom)
        assertEquals(LocalDate.of(2026, 11, 2), result.resultsWeekStart)
        assertEquals(2, result.results.size)
        assertEquals(4, result.results[0].score!!.goalsFor)
        // A game with no result still shows, as finished with nothing to read yet.
        assertNull(result.results[1].score)
        assertEquals(GameState.FINISHED, result.results[1].state)
        assertEquals(next, result.featured!!.id)
    }

    @Test
    fun `during the weekend the results are this weekend's, as games finish`() {
        game(futsal, "2026-11-07T10:00:00Z", score = 1 to 0)
        game(futsal, "2026-11-14T10:00:00Z", score = 3 to 3)
        game(volleyball, "2026-11-14T18:00:00Z")

        val saturday = Instant.parse("2026-11-14T13:00:00Z")
        val result = agenda.agenda(null, null, saturday)

        assertEquals(LocalDate.of(2026, 11, 9), result.resultsWeekStart)
        assertEquals(1, result.results.size)
        assertEquals(1, result.upcoming.size)
    }

    @Test
    fun `a week without games falls forward to the next day that has some`() {
        game(futsal, "2026-11-28T10:00:00Z")
        game(volleyball, "2026-11-28T16:00:00Z")
        game(volleyball, "2026-11-29T16:00:00Z")

        val result = agenda.agenda(null, null, friday)

        assertEquals(LocalDate.of(2026, 11, 28), result.upcomingFrom)
        assertEquals(2, result.upcoming.size)
        assertTrue(result.games.isEmpty())
    }

    @Test
    fun `a game being recorded live shows its score and takes the featured card`() {
        val running = game(futsal, "2026-11-13T09:30:00Z")
        game(futsal, "2026-11-14T10:00:00Z")
        lockRepository.save(GameRecordingLock(running, coach.id!!, "tablet", friday, friday.minusSeconds(30)))
        listOf("US", "THEM", "US").forEachIndexed { i, side -> goal(running, i, side) }

        val result = agenda.agenda(null, null, friday)

        val featured = result.featured!!
        assertEquals(running, featured.id)
        assertEquals(GameState.LIVE, featured.state)
        assertEquals(2, featured.live!!.goalsFor)
        assertEquals(1, featured.live!!.goalsAgainst)
        assertTrue(result.anyLive)
    }

    @Test
    fun `a game still recorded live reads as under way with its score for two and a half hours after kick-off`() {
        val running = game(futsal, "2026-11-13T09:00:00Z", score = 3 to 2)
        detailsRepository.findByEventId(running)!!.let {
            it.liveState = LiveState.IN_PROGRESS
            it.resultSource = ResultSource.LIVE
            detailsRepository.save(it)
        }

        val during = agenda.agenda(null, null, Instant.parse("2026-11-13T11:00:00Z")).featured!!
        assertEquals(GameState.LIVE, during.state)
        assertEquals(3, during.live!!.goalsFor)

        val after = agenda.agenda(null, null, Instant.parse("2026-11-13T11:31:00Z"))
            .games.single { it.id == running }
        assertEquals(GameState.FINISHED, after.state)
        assertEquals(3, after.score!!.goalsFor)
    }

    @Test
    fun `a game under way without the live tool is only running, and a stale recording is ignored`() {
        val running = game(volleyball, "2026-11-13T09:00:00Z")
        lockRepository.save(GameRecordingLock(running, coach.id!!, "tablet", friday, friday.minus(10, ChronoUnit.MINUTES)))

        val featured = agenda.agenda(null, null, friday).featured!!

        assertEquals(GameState.LIVE, featured.state)
        assertNull(featured.live)
    }

    @Test
    fun `a postponed game is listed but never featured, and a game without a time never runs`() {
        game(futsal, "2026-11-13T09:30:00Z", status = GameStatus.POSTPONED)
        val noTime = game(volleyball, "2026-11-13T12:00:00Z", tbd = true)

        val result = agenda.agenda(null, null, friday)

        assertEquals(noTime, result.featured!!.id)
        assertEquals(GameState.UPCOMING, result.featured!!.state)
        assertEquals(2, result.upcoming.size)
    }

    @Test
    fun `the agenda never leaves the season, which turns over on 1 August`() {
        val november = LocalDate.of(2026, 11, 14)
        assertEquals(LocalDate.of(2026, 8, 31), agenda.seasonWeek(LocalDate.of(2026, 8, 3), november))
        assertEquals(LocalDate.of(2027, 7, 26), agenda.seasonWeek(LocalDate.of(2027, 8, 9), november))
        assertEquals(LocalDate.of(2026, 11, 9), agenda.seasonWeek(LocalDate.of(2026, 11, 9), november))
        // In August the agenda already shows the season to come.
        assertEquals(LocalDate.of(2027, 8, 30), agenda.seasonWeek(LocalDate.of(2027, 8, 9), LocalDate.of(2027, 8, 10)))
    }

    @Test
    fun `the sport filter keeps one sport`() {
        game(futsal, "2026-11-14T10:00:00Z")
        game(volleyball, "2026-11-14T11:00:00Z")
        assertEquals(1, agenda.agenda(null, "Voleibol", friday).upcoming.size)
    }

    @Test
    fun `anyone can read the agenda, which carries no notes and is cached briefly`() {
        game(futsal, "2026-11-14T10:00:00Z")
        mvc.get("/api/v1/agenda") { param("week", "2026-11-09") }.andExpect {
            status { isOk() }
            header { string("Cache-Control", "max-age=60, public") }
            jsonPath("$.games[0].opponent.initials") { value("GF") }
            jsonPath("$.games[0].notes") { doesNotExist() }
        }
    }

    @Test
    fun `the admin bell lists played games without a score, three hours after they end`() {
        game(futsal, "2026-11-08T10:00:00Z")
        game(futsal, "2026-11-07T10:00:00Z", score = 2 to 0)
        game(volleyball, "2026-11-13T06:00:00Z")
        game(volleyball, "2026-11-12T10:00:00Z", status = GameStatus.CANCELLED)

        val missing = adminGames.missingResults(friday)

        assertEquals(listOf("Infantis A"), missing.map { it.teamName })
    }

    private fun game(
        team: Team,
        at: String,
        score: Pair<Int, Int>? = null,
        tbd: Boolean = false,
        status: GameStatus = GameStatus.SCHEDULED,
    ): UUID {
        val start = Instant.parse(at)
        val length = if (team.activity.sport == "Voleibol") 120L else 90L
        val event = eventRepository.save(
            TeamEvent(
                team.id!!,
                TeamEventType.GAME,
                startsAt = start,
                endsAt = start.plus(length, ChronoUnit.MINUTES),
                timeTbd = tbd,
            ),
        )
        detailsRepository.save(
            GameDetails(event.id!!, HomeAway.HOME, club.name, club.id, status = status).apply {
                goalsFor = score?.first
                goalsAgainst = score?.second
            },
        )
        return event.id!!
    }

    private fun goal(eventId: UUID, seq: Int, side: String) {
        logRepository.save(
            GameEvent(
                id = UUID.randomUUID(),
                eventId = eventId,
                half = 1,
                second = seq * 60,
                seq = seq.toLong(),
                team = side,
                type = GameEventType.GOAL,
                recordedAt = friday,
            ),
        )
    }

    private fun team(name: String, sport: String, coach: Coach): Team {
        val activity = activityRepository.save(
            Activity(
                sport = sport,
                level = name,
                season = SEASON,
                price = BigDecimal("30.00"),
                location = "Pavilhão",
                program = "Regular",
            ),
        )
        val team = Team(name = name, activity = activity)
        team.coaches.add(coach)
        return teamRepository.saveAndFlush(team)
    }

    private companion object {
        const val SEASON = "2026/2027"
    }
}
