package pt.adcca.controller

import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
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
import pt.adcca.model.Athlete
import pt.adcca.model.CalledUpPlayer
import pt.adcca.model.CallUp
import pt.adcca.model.Coach
import pt.adcca.model.OpponentClub
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.model.enums.Gender
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CallUpRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.OpponentClubRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamRepository

/** The admin loads a team's games; the coach finds them in the portal and adds the rest. */
class AdminGamesIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var clubRepository: OpponentClubRepository
    @Autowired private lateinit var callUpRepository: CallUpRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var competitionRepository: pt.adcca.repository.TeamCompetitionRepository

    private lateinit var mvc: MockMvc
    private lateinit var futsal: Team
    private lateinit var volleyball: Team
    private lateinit var vilar: OpponentClub

    private val adminJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_ADMIN"))
    private val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        seasonRepository.saveAndFlush(Season(name = SEASON).apply { isActive = true })
        val coach = coachRepository.save(Coach(name = "Rui Treinador").apply { cognitoSub = "agenda-sub" })
        futsal = team("Infantis A", "Futsal", coach)
        volleyball = team("Iniciados", "Voleibol", coach)
        team("Xadrez", "Xadrez", coach)
        vilar = clubRepository.save(OpponentClub(name = "CR Vilar", nameKey = "cr vilar", pavilionName = "Pavilhão de Vilar"))
    }

    @Test
    fun `only Futsal and Voleibol teams can have games loaded`() {
        mvc.get("/api/v1/admin/games/teams") {
            with(adminJwt)
            param("season", SEASON)
        }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(2) }
            jsonPath("$[0].coaches[0]") { value("Rui Treinador") }
        }
    }

    @Test
    fun `the admin reads a team's competitions to put a game on one, and a coach cannot`() {
        competitionRepository.saveAndFlush(
            pt.adcca.model.TeamCompetition(team = futsal, season = SEASON, competitionName = "Distrital", phase = "1.ª Série"),
        )
        mvc.get("/api/v1/admin/games/teams/${futsal.id}/competitions") { with(adminJwt) }.andExpect {
            status { isOk() }
            jsonPath("$[0].name") { value("Distrital") }
            jsonPath("$[0].phase") { value("1.ª Série") }
        }
        mvc.get("/api/v1/admin/games/teams/${futsal.id}/competitions") { with(coachJwt) }
            .andExpect { status { isForbidden() } }
    }

    @Test
    fun `the admin loads several jornadas at once and the coach sees them`() {
        val rows = listOf("2026-10-10T09:00:00Z" to "HOME", "2026-10-17T15:00:00Z" to "AWAY")
            .joinToString(",") { (at, side) -> row(at, side) }
        mvc.post("/api/v1/admin/games/teams/${futsal.id}/bulk") {
            with(adminJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"games":[$rows]}"""
        }.andExpect {
            status { isCreated() }
            jsonPath("$.length()") { value(2) }
            jsonPath("$[1].event.game.venue") { value("Pavilhão de Vilar") }
            jsonPath("$[0].event.updatedByName") { value("Direção") }
        }

        mvc.get("/api/v1/admin/coaches/my-teams/${futsal.id}/calendar") {
            with(coachJwt)
            param("from", "2026-10-01")
            param("to", "2026-10-31")
        }.andExpect {
            status { isOk() }
            jsonPath("$.events.length()") { value(2) }
            jsonPath("$.events[0].game.opponent") { value("CR Vilar") }
        }
    }

    @Test
    fun `one bad row refuses the whole season grid`() {
        val bad = """{"startsAt":"2026-10-24T09:00:00Z","game":{"homeAway":"HOME","opponentClubId":"${UUID.randomUUID()}"}}"""
        mvc.post("/api/v1/admin/games/teams/${futsal.id}/bulk") {
            with(adminJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"games":[${row("2026-10-10T09:00:00Z", "HOME")},$bad]}"""
        }.andExpect { status { isBadRequest() } }
        mvc.get("/api/v1/admin/games") {
            with(adminJwt)
            param("teamId", futsal.id.toString())
        }.andExpect { jsonPath("$.length()") { value(0) } }
    }

    @Test
    fun `the week view lists every team's games, and the admin types a score`() {
        val id = create(futsal, "2026-11-07T10:00:00Z")
        create(volleyball, "2026-11-08T15:00:00Z")
        create(futsal, "2026-11-14T10:00:00Z")

        mvc.get("/api/v1/admin/games") {
            with(adminJwt)
            param("season", SEASON)
            param("from", "2026-11-02")
            param("to", "2026-11-08")
        }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(2) }
            jsonPath("$[1].sport") { value("Voleibol") }
        }

        mvc.put("/api/v1/admin/games/teams/${futsal.id}/$id") {
            with(adminJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"startsAt":"2026-11-07T10:00:00Z","version":0,
                "game":{"homeAway":"HOME","opponentClubId":"${vilar.id}","result":{"goalsFor":4,"goalsAgainst":2}}}"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.event.game.result.goalsFor") { value(4) }
        }
    }

    @Test
    fun `deleting a game with a call-up says what is at stake`() {
        val id = create(futsal, "2026-11-07T10:00:00Z")
        val parent = parentRepository.save(
            Parent(name = "Mãe", email = "agenda@test.com", relation = ParentRelation.MAE, nif = "999999990", address = "Rua A"),
        )
        val athlete = athleteRepository.save(
            Athlete(name = "Ana", birthDate = LocalDate.of(2014, 3, 1), gender = Gender.F, parent = parent),
        )
        callUpRepository.save(CallUp(UUID.fromString(id)).apply { players.add(CalledUpPlayer(athlete.id!!)) })
        mvc.get("/api/v1/admin/games/teams/${futsal.id}/$id/at-stake") { with(adminJwt) }.andExpect {
            jsonPath("$.calledUp") { value(1) }
            jsonPath("$.any") { value(true) }
        }
        mvc.get("/api/v1/admin/coaches/my-teams/${futsal.id}/calendar/events/$id/at-stake") { with(coachJwt) }
            .andExpect { jsonPath("$.calledUp") { value(1) } }
        mvc.delete("/api/v1/admin/games/teams/${futsal.id}/$id") { with(adminJwt) }
            .andExpect { status { isNoContent() } }
    }

    @Test
    fun `coaches cannot use the admin's games API`() {
        mvc.get("/api/v1/admin/games/teams") {
            with(coachJwt)
            param("season", SEASON)
        }.andExpect { status { isForbidden() } }
    }

    private fun row(at: String, side: String) =
        """{"startsAt":"$at","game":{"homeAway":"$side","opponentClubId":"${vilar.id}"}}"""

    private fun create(team: Team, at: String): String {
        val body = mvc.post("/api/v1/admin/games/teams/${team.id}") {
            with(adminJwt)
            contentType = MediaType.APPLICATION_JSON
            content = row(at, "HOME")
        }.andReturn().response.contentAsString
        return Regex("\"event\":\\{\"id\":\"([^\"]+)\"").find(body)!!.groupValues[1]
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
