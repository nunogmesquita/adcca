package pt.adcca.controller

import com.fasterxml.jackson.module.kotlin.jacksonObjectMapper
import java.time.Instant
import kotlin.text.Charsets.UTF_8
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.core.io.ClassPathResource
import org.springframework.http.MediaType
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.put
import pt.adcca.TeamTestSupport
import pt.adcca.model.Athlete
import pt.adcca.model.Coach
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Season

/** What the club writes for itself about an athlete. */
class AthleteNotesIT : TeamTestSupport() {

    @Autowired private lateinit var jdbc: JdbcTemplate

    private lateinit var athlete: Athlete

    @BeforeEach
    fun seed() {
        seasonRepository.saveAndFlush(Season(name = SEASON, isActive = true))
        val futsal = activity("INICIADOS")
        athlete = enrol("Ana", futsal)
        val coach = coachRepository.save(Coach(name = "Coach").apply { cognitoSub = "athlete-notes-coach-sub" })
        teamOf("Iniciados A", futsal, coach, athlete)
    }

    private fun save(notes: String?) = mvc.put("/api/v1/admin/athletes/${athlete.id}/notes") {
        with(adminJwt)
        contentType = MediaType.APPLICATION_JSON
        content = jacksonObjectMapper().writeValueAsString(mapOf("notes" to notes))
    }

    private fun notes() = athleteRepository.findById(athlete.id!!).get().notes

    @Test
    fun `an admin writes the notes, and an empty text clears them`() {
        save("  Boleia com o avô.\nFalar com a mãe à noite. ").andExpect {
            status { isOk() }
            jsonPath("$.notes") { value("Boleia com o avô.\nFalar com a mãe à noite.") }
        }

        save(" ").andExpect {
            status { isOk() }
            jsonPath("$.notes") { value(null) }
        }
        assertThat(notes()).isNull()
    }

    @Test
    fun `the coach's view of the athlete leaves the notes out`() {
        save("Mensalidade combinada com a direção").andExpect { status { isOk() } }

        val seen = mvc.get("/api/v1/admin/athletes/${athlete.id}") { with(coachJwt) }
            .andExpect { status { isOk() } }.andReturn().response.contentAsString

        assertThat(seen).contains(athlete.name).doesNotContain("combinada")
    }

    @Test
    fun `an erased athlete takes no notes`() {
        athleteRepository.saveAndFlush(athlete.apply { anonymizedAt = Instant.now() })

        save("Voltou?").andExpect { status { isBadRequest() } }
    }

    @Test
    fun `what the club had put in the Observações goes to the notes, and the parent's words come back`() {
        fun submission(observations: String?, sent: Map<String, Any?>?) = submissionRepository.saveAndFlush(
            EnrollmentSubmission(athlete = athlete, parent = athlete.parent, season = SEASON).apply {
                this.observations = observations
                snapshot = sent
            },
        )
        val edited = submission("Tem asma. Pagou em mão.", mapOf("observations" to "Tem asma."))
        val added = submission("Irmã do Rui", mapOf("observations" to null))
        val untouched = submission("Só às terças", mapOf("observations" to "Só às terças"))
        val beforeCopies = submission("Antiga", null)

        jdbc.execute(
            ClassPathResource("db/migration/V103__notes_from_edited_observations.sql").getContentAsString(UTF_8),
        )

        assertThat(notes()).isEqualTo("Tem asma. Pagou em mão.\n\nIrmã do Rui")
        val now = listOf(edited, added, untouched, beforeCopies)
            .map { submissionRepository.findById(it.id!!).get().observations }
        assertThat(now).containsExactly("Tem asma.", null, "Só às terças", "Antiga")
    }
}
