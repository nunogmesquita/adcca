package pt.adcca.controller

import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.put
import pt.adcca.TeamTestSupport
import pt.adcca.model.Athlete
import pt.adcca.model.AthleteInjury
import pt.adcca.model.Coach
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.repository.AthleteInjuryRepository

/** The injured box over HTTP: it opens, notes and ends an athlete's injuries. */
class InjuryIT : TeamTestSupport() {

    @Autowired private lateinit var enrollmentRepository: pt.adcca.repository.EnrollmentRepository
    @Autowired private lateinit var injuryRepository: AthleteInjuryRepository

    private lateinit var team: Team
    private lateinit var ana: Athlete
    private lateinit var stranger: Athlete

    private val today = LocalDate.now(java.time.ZoneId.of("Europe/Lisbon"))

    @BeforeEach
    fun seed() {
        seasonRepository.saveAndFlush(Season(name = SEASON, isActive = true))
        val me = coachRepository.save(Coach(name = "Injury Me").apply { cognitoSub = "injury-sub" })
        val activity = activity("INICIADOS")
        ana = enrol("Ana", activity)
        team = teamOf("Iniciados A", activity, me, ana)
        stranger = enrol("Outra", activity("JUVENIS"))
    }

    private fun save(body: String, athlete: Athlete = ana): ResultActionsDsl =
        mvc.put("/api/v1/coach/athletes/${athlete.id}/availability") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = body
        }

    private fun injuries() = injuryRepository.findByAthleteIdIn(listOf(ana.id!!)).sortedBy { it.createdAt }

    @Test
    fun `ticking opens an injury today, and unticking ends it today and keeps it`() {
        save("""{"injured":true,"note":" Entorse "}""").andExpect {
            status { isOk() }
            jsonPath("$.injury.startedOn") { value(today.toString()) }
            jsonPath("$.injury.note") { value("Entorse") }
        }
        save("""{"injured":false}""").andExpect { jsonPath("$.injury") { value(null) } }
        val saved = injuries().single()
        assertEquals(today, saved.endedOn)
        assertEquals("Entorse", saved.description)

        save("""{"injured":true}""").andExpect { jsonPath("$.injury") { exists() } }
        assertEquals(2, injuries().size)
    }

    @Test
    fun `saving again changes the note, not the day, and leaves the injuries before alone`() {
        injuryRepository.saveAndFlush(
            AthleteInjury(ana.id!!, today.minusDays(60), today.minusDays(40), "Antiga", notes = "Gelo"),
        )
        injuryRepository.saveAndFlush(AthleteInjury(ana.id!!, today.minusDays(5)))
        save("""{"injured":true,"note":"Joelho"}""").andExpect {
            jsonPath("$.injury.startedOn") { value(today.minusDays(5).toString()) }
            jsonPath("$.injury.note") { value("Joelho") }
        }
        save("""{"injured":true,"note":""}""").andExpect { jsonPath("$.injury.note") { value(null) } }
        val old = injuries().first()
        assertEquals("Antiga" to "Gelo", old.description to old.notes)
        assertEquals(today.minusDays(40), old.endedOn)
    }

    @Test
    fun `an injury from a game takes the game's day, and adds none to an athlete already injured`() {
        val day = today.minusDays(2)
        save("""{"injured":true,"note":"Joelho","startedOn":"$day"}""")
            .andExpect { jsonPath("$.injury.startedOn") { value(day.toString()) } }
        save("""{"injured":true,"startedOn":"$today"}""").andExpect {
            jsonPath("$.injury.startedOn") { value(day.toString()) }
            jsonPath("$.injury.note") { value("Joelho") }
        }
        assertEquals(1, injuries().size)
    }

    @Test
    fun `what cannot be is refused`() {
        save("{}").andExpect { status { isBadRequest() } }
        save("""{"injured":true,"startedOn":"${today.plusDays(1)}"}""").andExpect { status { isBadRequest() } }
        save("""{"injured":true,"note":"${"a".repeat(501)}"}""").andExpect { status { isBadRequest() } }
        assertEquals(0, injuries().size)
    }

    @Test
    fun `only a coach of the current squad writes`() {
        save("""{"injured":true}""", stranger).andExpect { status { isForbidden() } }

        val enrollment = enrollmentRepository.findByAthleteId(ana.id!!).single()
        enrollment.status = EnrollmentStatus.CANCELLED
        enrollmentRepository.saveAndFlush(enrollment)
        save("""{"injured":true}""").andExpect { status { isForbidden() } }
    }

    @Test
    fun `an open injury shows on the squad of every team the athlete plays in`() {
        save("""{"injured":true,"note":"Entorse"}""")
        mvc.get("/api/v1/admin/coaches/my-teams/${team.id}/squad") { with(coachJwt) }.andExpect {
            jsonPath("$[0].injury.note") { value("Entorse") }
            jsonPath("$[0].injury.startedOn") { value(today.toString()) }
        }
    }
}
