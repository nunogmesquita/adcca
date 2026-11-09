package pt.adcca.controller

import java.math.BigDecimal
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
import pt.adcca.model.Team
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamRepository

/** What a coach can and cannot open on a team, by the team's sport. */
class SimpleSportCoachIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var teamRepository: TeamRepository

    private lateinit var mvc: MockMvc
    private lateinit var chess: Team
    private lateinit var futsal: Team
    private lateinit var volleyball: Team

    private val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        seasonRepository.saveAndFlush(Season(name = SEASON).apply { isActive = true })
        val me = coachRepository.save(Coach(name = "Simple Me").apply { cognitoSub = "simple-sport-sub" })
        chess = teamOf("Xadrez A", "Xadrez", me)
        futsal = teamOf("Iniciados A", "Futsal", me)
        volleyball = teamOf("Infantis", "Voleibol", me)
    }

    @Test
    fun `the squad of a team without the whole portal still opens`() {
        mvc.get("$MY_TEAMS/${chess.id}/squad") { with(coachJwt) }.andExpect { status { isOk() } }
    }

    @Test
    fun `physical data of a team without the whole portal is refused`() {
        mvc.get("$MY_TEAMS/${chess.id}/physical") { with(coachJwt) }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `warm-ups of a team without the whole portal are refused`() {
        mvc.get("$MY_TEAMS/${chess.id}/warmup") { with(coachJwt) }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `physical data of a futsal team still opens`() {
        mvc.get("$MY_TEAMS/${futsal.id}/physical") { with(coachJwt) }.andExpect { status { isOk() } }
    }

    @Test
    fun `a volleyball team opens its physical data and its plan`() {
        mvc.get("$MY_TEAMS/${volleyball.id}/physical") { with(coachJwt) }.andExpect { status { isOk() } }
        mvc.get("$MY_TEAMS/${volleyball.id}/plan") { with(coachJwt) }.andExpect { status { isOk() } }
    }

    @Test
    fun `a volleyball team has no warm-up and no live-game season log`() {
        mvc.get("$MY_TEAMS/${volleyball.id}/warmup") { with(coachJwt) }.andExpect { status { isBadRequest() } }
        mvc.get("$MY_TEAMS/${volleyball.id}/games/logs") { with(coachJwt) }.andExpect { status { isBadRequest() } }
    }

    private fun teamOf(name: String, sport: String, staff: Coach): Team {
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
        return teamRepository.saveAndFlush(Team(name = name, activity = activity).apply { coaches.add(staff) })
    }

    private companion object {
        const val SEASON = "2026/2027"
        const val MY_TEAMS = "/api/v1/admin/coaches/my-teams"
    }
}
