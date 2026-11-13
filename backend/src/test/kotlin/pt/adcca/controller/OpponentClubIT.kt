package pt.adcca.controller

import java.math.BigDecimal
import java.time.Instant
import java.time.temporal.ChronoUnit
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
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
import pt.adcca.model.GameDetails
import pt.adcca.model.OpponentClub
import pt.adcca.model.Team
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.HomeAway
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.GameDetailsRepository
import pt.adcca.repository.OpponentClubRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository

/** The opponent clubs list that admins and coaches keep together. */
class OpponentClubIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var clubRepository: OpponentClubRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var eventRepository: TeamEventRepository
    @Autowired private lateinit var gameRepository: GameDetailsRepository

    private lateinit var mvc: MockMvc
    private val adminJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_ADMIN"))
    private val parentJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_PARENT"))

    @BeforeEach
    fun setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
    }

    private fun create(body: String) = mvc.post(PATH) {
        with(adminJwt)
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    @Test
    fun `a new club gets initials, and a second one with the same name is refused`() {
        create("""{"name":"  GD   Fontelo ","pavilionName":"Pavilhão do Fontelo"}""").andExpect {
            status { isCreated() }
            jsonPath("$.name") { value("GD Fontelo") }
            jsonPath("$.initials") { value("GF") }
            jsonPath("$.updatedByName") { value("Direção") }
            jsonPath("$.games") { value(0) }
        }
        create("""{"name":"gd fontelo"}""").andExpect { status { isConflict() } }
    }

    @Test
    fun `a maps link must be https`() {
        create("""{"name":"CR Vilar","pavilionMapsUrl":"javascript:alert(1)"}""").andExpect { status { isBadRequest() } }
    }

    @Test
    fun `only admins and coaches see the list`() {
        mvc.get(PATH) { with(parentJwt) }.andExpect { status { isForbidden() } }
        mvc.get(PATH).andExpect { status { isUnauthorized() } }
    }

    @Test
    fun `renaming a club renames its games`() {
        val club = clubRepository.save(OpponentClub(name = "Lamacaes", nameKey = "lamacaes"))
        val game = gameAgainst(club)
        mvc.put("$PATH/${club.id}") {
            with(adminJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"name":"CF Lamaçães"}"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.games") { value(1) }
        }
        assertEquals("CF Lamaçães", gameRepository.findById(game.id!!).get().opponent)
    }

    @Test
    fun `a club with games cannot be deleted, but it can be merged into another`() {
        val typo = clubRepository.save(OpponentClub(name = "G.D. Fontelo", nameKey = "g.d. fontelo"))
        val kept = clubRepository.save(OpponentClub(name = "GD Fontelo", nameKey = "gd fontelo", pavilionName = "Fontelo"))
        val game = gameAgainst(typo)

        mvc.delete("$PATH/${typo.id}") { with(adminJwt) }.andExpect { status { isConflict() } }

        mvc.post("$PATH/${typo.id}/merge") {
            with(adminJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"intoId":"${kept.id}"}"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.games") { value(1) }
            jsonPath("$.pavilionName") { value("Fontelo") }
        }
        val moved = gameRepository.findById(game.id!!).get()
        assertEquals(kept.id, moved.opponentClubId)
        assertEquals("GD Fontelo", moved.opponent)
        assertFalse(clubRepository.existsById(typo.id!!))
    }

    @Test
    fun `merging a club into itself is refused`() {
        val club = clubRepository.save(OpponentClub(name = "AD Ribeira", nameKey = "ad ribeira"))
        mvc.post("$PATH/${club.id}/merge") {
            with(adminJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"intoId":"${club.id}"}"""
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a club nobody played can be deleted`() {
        val club = clubRepository.save(OpponentClub(name = "SC Monte Real", nameKey = "sc monte real"))
        mvc.delete("$PATH/${club.id}") { with(adminJwt) }.andExpect { status { isNoContent() } }
        assertFalse(clubRepository.existsById(club.id!!))
    }

    private fun gameAgainst(club: OpponentClub): GameDetails {
        val activity = activityRepository.save(
            Activity(
                sport = "Futsal",
                level = "Iniciados",
                season = "2026/2027",
                price = BigDecimal("30.00"),
                location = "Pavilhão",
                program = "Regular",
            ),
        )
        val team = teamRepository.saveAndFlush(Team(name = "Iniciados", activity = activity))
        val start = Instant.now().plus(3, ChronoUnit.DAYS)
        val event = eventRepository.save(
            TeamEvent(team.id!!, TeamEventType.GAME, startsAt = start, endsAt = start.plus(90, ChronoUnit.MINUTES)),
        )
        return gameRepository.save(GameDetails(event.id!!, HomeAway.HOME, club.name, club.id))
    }

    private companion object {
        const val PATH = "/api/v1/coach/opponent-clubs"
    }
}
