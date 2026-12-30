package pt.adcca.controller

import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Athlete
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository

/** An admin moves an athlete to another guardian; the past stays with the previous one. */
class GuardianChangeIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var seasonRepository: SeasonRepository

    @Test
    fun `moves the athlete to an existing parent, archiving the one left without athletes`() {
        val previous = parent("Pai")
        val athlete = athlete(previous)
        val submission = submissionRepository.saveAndFlush(
            EnrollmentSubmission(athlete = athlete, parent = previous, season = "2026/2027", consentCancel = true, consentData = true),
        )
        val next = parent("Mãe").apply { deletedAt = java.time.Instant.now() }.let { parentRepository.saveAndFlush(it) }

        change(athlete, """{"parentId":"${next.id}"}""").andExpect { status { isNoContent() } }

        assertEquals(next.id, athleteRepository.findById(athlete.id!!).get().parent.id)
        assertNotNull(parentRepository.findById(previous.id!!).get().deletedAt)
        assertNull(parentRepository.findById(next.id!!).get().deletedAt)
        // The submission (and its consents) stays as the previous parent's log.
        assertEquals(previous.id, submissionRepository.findById(submission.id!!).get().parent.id)
        mockMvc.get("/api/v1/admin/athletes/${athlete.id}/history").andExpect {
            jsonPath("$[0].type") { value("PARENT_CHANGED") }
            jsonPath("$[0].details.fromParentName") { value(previous.name) }
            jsonPath("$[0].details.toParentName") { value(next.name) }
        }
    }

    @Test
    fun `lists the guardian left without athletes among the archived, with no sign-up this season`() {
        seasonRepository.saveAndFlush(Season(name = "2026/2027", isActive = true))
        val previous = parent("Avô")

        change(athlete(previous), """{"parentId":"${parent("Mãe").id}"}""").andExpect { status { isNoContent() } }

        mockMvc.get("/api/v1/admin/parents?includeDeleted=true&season=2026/2027").andExpect {
            status { isOk() }
            jsonPath("$[?(@.id == '${previous.id}')].deletedAt") { isNotEmpty() }
        }
    }

    @Test
    fun `creates the new parent on the spot, and keeps a parent that still has an athlete`() {
        val previous = parent("Avó")
        val athlete = athlete(previous)
        athlete(previous)
        val email = "novo-${System.nanoTime()}@test.com"

        change(athlete, """{"newParent":{"name":"Tia Nova","email":"$email","relation":"OUTRO","whatsAppConsent":false}}""")
            .andExpect { status { isNoContent() } }

        val created = parentRepository.findByEmailIncludingDeleted(email).orElseThrow()
        assertEquals(created.id, athleteRepository.findById(athlete.id!!).get().parent.id)
        assertNull(parentRepository.findById(previous.id!!).get().deletedAt)
    }

    @Test
    fun `refuses the same parent, a missing target and an email already in use`() {
        val previous = parent("Pai")
        val athlete = athlete(previous)

        change(athlete, """{"parentId":"${previous.id}"}""").andExpect { status { isBadRequest() } }
        change(athlete, "{}").andExpect { status { isBadRequest() } }
        change(athlete, """{"newParent":{"name":"X","email":"${previous.email}","relation":"PAI","whatsAppConsent":false}}""")
            .andExpect { status { isBadRequest() } }
    }

    private fun change(athlete: Athlete, body: String) =
        mockMvc.put("/api/v1/admin/athletes/${athlete.id}/parent") {
            contentType = MediaType.APPLICATION_JSON
            content = body
        }

    private fun parent(name: String): Parent = parentRepository.saveAndFlush(
        Parent(name = name, email = "g-${System.nanoTime()}@test.com", relation = ParentRelation.PAI),
    )

    private fun athlete(parent: Parent): Athlete = athleteRepository.saveAndFlush(
        Athlete(name = "A${System.nanoTime()}", birthDate = LocalDate.of(2015, 2, 2), gender = Gender.M, parent = parent),
    )
}
