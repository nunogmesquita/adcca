package pt.adcca.controller

import java.time.LocalDate
import java.time.ZoneId
import java.time.temporal.ChronoUnit
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.get
import pt.adcca.TeamTestSupport
import pt.adcca.model.Athlete
import pt.adcca.model.AthleteInjury
import pt.adcca.model.CallUp
import pt.adcca.model.CalledUpPlayer
import pt.adcca.model.Coach
import pt.adcca.model.GameDetails
import pt.adcca.model.Season
import pt.adcca.model.SessionAttendance
import pt.adcca.model.Team
import pt.adcca.model.TrainingBlock
import pt.adcca.model.TeamEvent
import pt.adcca.model.TeamWeekPlan
import pt.adcca.model.enums.AttendanceStatus
import pt.adcca.model.enums.HomeAway
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.AthleteInjuryRepository
import pt.adcca.repository.CallUpRepository
import pt.adcca.repository.GameDetailsRepository
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamWeekPlanRepository
import pt.adcca.repository.TrainingBlockRepository

/** The coach's dashboard to-dos, worked out live from what has and has not been done. */
class CoachTodoIT : TeamTestSupport() {

    @Autowired private lateinit var attendanceRepository: SessionAttendanceRepository
    @Autowired private lateinit var callUpRepository: CallUpRepository
    @Autowired private lateinit var gameRepository: GameDetailsRepository
    @Autowired private lateinit var injuryRepository: AthleteInjuryRepository
    @Autowired private lateinit var blockRepository: TrainingBlockRepository
    @Autowired private lateinit var weekRepository: TeamWeekPlanRepository

    private lateinit var me: Coach
    private lateinit var team: Team
    private lateinit var foreign: Team
    private lateinit var ana: Athlete

    private val lisbon = ZoneId.of("Europe/Lisbon")
    private val today = LocalDate.now(lisbon)

    @BeforeEach
    fun seed() {
        seasonRepository.saveAndFlush(Season(name = SEASON, isActive = true))
        me = coachRepository.save(
            Coach(name = "Todo Me").apply {
                cognitoSub = "todo-sub"
                profileCompletedAt = java.time.Instant.now()
            },
        )
        val activity = activity("INICIADOS")
        ana = enrol("Ana", activity)
        team = teamOf("Iniciados A", activity, me, ana)
        foreign = teamOf("Juvenis", activity("JUVENIS"), coachRepository.save(Coach(name = "Other")))
    }

    private fun at(daysFromToday: Long, of: Team, type: TeamEventType) =
        today.plusDays(daysFromToday).atTime(18, 0).atZone(lisbon).toInstant().let {
            eventRepository.saveAndFlush(TeamEvent(of.id!!, type, null, it, it.plus(90, ChronoUnit.MINUTES)))
        }

    private fun todos() = mvc.get("/api/v1/coach/todos") { with(coachJwt) }

    @Test
    fun `a past training without attendance is a to-do until attendance is taken`() {
        val training = at(-1, team, TeamEventType.TRAINING)
        todos().andExpect {
            status { isOk() }
            jsonPath("$[?(@.type=='ATTENDANCE_MISSING')].eventId") { value(training.id.toString()) }
            jsonPath("$[?(@.type=='ATTENDANCE_MISSING')].teamName") { value("Iniciados A") }
        }
        attendanceRepository.saveAndFlush(SessionAttendance(eventId = training.id!!, athleteId = ana.id, status = AttendanceStatus.PRESENT))
        todos().andExpect { jsonPath("$[?(@.type=='ATTENDANCE_MISSING')]") { isEmpty() } }
    }

    @Test
    fun `a team with nobody in it is not asked for attendance`() {
        val empty = teamOf("Iniciados B", team.activity, me)
        at(-1, empty, TeamEventType.TRAINING)
        todos().andExpect { jsonPath("$[?(@.type=='ATTENDANCE_MISSING')]") { isEmpty() } }
    }

    @Test
    fun `old and future trainings are not asked for`() {
        at(-90, team, TeamEventType.TRAINING)
        at(2, team, TeamEventType.TRAINING)
        todos().andExpect { jsonPath("$[?(@.type=='ATTENDANCE_MISSING')]") { isEmpty() } }
    }

    @Test
    fun `a game within a week without call-up is an alert, and a played one asks for nothing more`() {
        val next = at(3, team, TeamEventType.GAME)
        gameRepository.saveAndFlush(GameDetails(next.id!!, HomeAway.HOME, "Rivais"))
        val far = at(10, team, TeamEventType.GAME)
        gameRepository.saveAndFlush(GameDetails(far.id!!, HomeAway.HOME, "Longe"))
        val played = at(-1, team, TeamEventType.GAME)
        gameRepository.saveAndFlush(GameDetails(played.id!!, HomeAway.AWAY, "Vizinhos"))
        callUpRepository.saveAndFlush(CallUp(played.id!!).apply { players.add(CalledUpPlayer(ana.id!!)) })
        todos().andExpect {
            jsonPath("$[?(@.type=='CALLUP_MISSING')].eventId") { value(next.id.toString()) }
            jsonPath("$[?(@.type=='CALLUP_MISSING')].detail") { value("Rivais") }
            jsonPath("$[?(@.eventId=='${played.id}')]") { isEmpty() }
            jsonPath("$[?(@.type=='GROWTH_DUE')]") { isEmpty() }
        }
    }

    @Test
    fun `a live game still open 2h30 after kickoff is an alert`() {
        val game = at(-1, team, TeamEventType.GAME)
        gameRepository.saveAndFlush(
            GameDetails(game.id!!, HomeAway.HOME, "Rivais").apply { liveState = pt.adcca.model.enums.LiveState.IN_PROGRESS },
        )
        todos().andExpect { jsonPath("$[?(@.type=='GAME_STILL_LIVE')].eventId") { value(game.id.toString()) } }
    }

    @Test
    fun `the coach's next and last game per team are on Início`() {
        val next = at(3, team, TeamEventType.GAME)
        gameRepository.saveAndFlush(GameDetails(next.id!!, HomeAway.AWAY, "Rivais"))
        val played = at(-2, team, TeamEventType.GAME)
        gameRepository.saveAndFlush(
            GameDetails(played.id!!, HomeAway.HOME, "Vizinhos").apply {
                goalsFor = 3
                goalsAgainst = 1
            },
        )
        callUpRepository.saveAndFlush(CallUp(played.id!!).apply { players.add(CalledUpPlayer(ana.id!!)) })
        mvc.get("/api/v1/coach/games-overview") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].teamName") { value("Iniciados A") }
            jsonPath("$[0].last.opponent") { value("Vizinhos") }
            jsonPath("$[0].last.goalsFor") { value(3) }
            jsonPath("$[0].last.inProgress") { value(false) }
            jsonPath("$[0].next.opponent") { value("Rivais") }
            jsonPath("$[0].next.calledUp") { value(0) }
        }
    }

    @Test
    fun `an open injury of the squad is a to-do`() {
        injuryRepository.saveAndFlush(AthleteInjury(athleteId = ana.id!!, startedOn = today.minusDays(2)))
        todos().andExpect {
            jsonPath("$[?(@.type=='INJURY_OPEN')].athleteName") { value("Ana") }
            jsonPath("$[?(@.type=='INJURY_OPEN')].teamName") { value("Iniciados A") }
        }
    }

    @Test
    fun `an unfinished profile is a to-do`() {
        me.profileCompletedAt = null
        coachRepository.saveAndFlush(me)
        todos().andExpect { jsonPath("$[?(@.type=='PROFILE_INCOMPLETE')]") { isNotEmpty() } }
        me.profileCompletedAt = java.time.Instant.now()
        coachRepository.saveAndFlush(me)
        todos().andExpect { jsonPath("$[?(@.type=='PROFILE_INCOMPLETE')]") { isEmpty() } }
    }

    @Test
    fun `a team that plans is nudged while no block covers today`() {
        todos().andExpect { jsonPath("$[?(@.type=='PLAN_MISSING')].teamId") { value(team.id.toString()) } }
        val today = java.time.LocalDate.now()
        blockRepository.saveAndFlush(TrainingBlock(team.id!!, "Contenção", today, today.plusDays(7)))
        todos().andExpect { jsonPath("$[?(@.type=='PLAN_MISSING')]") { isEmpty() } }
    }

    @Test
    fun `objectives written for this week are enough, without a block`() {
        val monday = today.with(java.time.temporal.TemporalAdjusters.previousOrSame(java.time.DayOfWeek.MONDAY))
        val week = weekRepository.saveAndFlush(TeamWeekPlan(team.id!!, monday).apply { lastGameNotes = "Nota" })
        todos().andExpect { jsonPath("$[?(@.type=='PLAN_MISSING')].teamId") { value(team.id.toString()) } }
        weekRepository.saveAndFlush(week.apply { objectives = listOf("Transições 2x1") })
        todos().andExpect { jsonPath("$[?(@.type=='PLAN_MISSING')]") { isEmpty() } }
    }

    @Test
    fun `other teams' work is not on this coach's list`() {
        at(-1, foreign, TeamEventType.TRAINING)
        todos().andExpect { jsonPath("$[?(@.type=='ATTENDANCE_MISSING')]") { isEmpty() } }
        mvc.get("/api/v1/coach/todos").andExpect { status { isUnauthorized() } }
    }

    @Test
    fun `a team that asks for the medical exam counts the players still without a valid one`() {
        todos().andExpect {
            jsonPath("$[?(@.type=='EMD_DUE')].teamName") { value("Iniciados A") }
            jsonPath("$[?(@.type=='EMD_DUE')].detail") { value("1") }
        }
    }
}
