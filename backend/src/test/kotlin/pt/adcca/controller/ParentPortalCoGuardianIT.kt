package pt.adcca.controller

import java.math.BigDecimal
import java.time.LocalDate
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.AthleteCoGuardian
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteCoGuardianRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentChangeLogRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.service.ParentVerificationTokenService

/** A co-guardian follows and edits the children they were added to, but never buys for them. */
class ParentPortalCoGuardianIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc
    @Autowired private lateinit var tokenService: ParentVerificationTokenService
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var coGuardianRepository: AthleteCoGuardianRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var enrollmentRepository: EnrollmentRepository
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var changeLogRepository: ParentChangeLogRepository

    private val season = "2026/2027"

    @BeforeEach
    fun activeSeason() {
        seasonRepository.saveAndFlush(Season(name = season, isActive = true))
    }

    @Test
    fun `a co-guardian sees only the child they were added to, as co, never renewable`() {
        val main = parent("Ana Ferreira")
        val shared = athlete(main, "Tomás")
        athlete(main, "Inês")
        val co = parent("Rui Costa")
        link(shared, co)

        mockMvc.get("/api/v1/parent/me") { header(HEADER, tokenService.issue(co.email)) }.andExpect {
            status { isOk() }
            jsonPath("$.name") { value("Rui Costa") }
            jsonPath("$.children.length()") { value(1) }
            jsonPath("$.children[0].name") { value("Tomás") }
            jsonPath("$.children[0].role") { value("CO") }
            jsonPath("$.children[0].renewable") { value(false) }
        }
        mockMvc.get("/api/v1/parent/me") { header(HEADER, tokenService.issue(main.email)) }.andExpect {
            jsonPath("$.children.length()") { value(2) }
            jsonPath("$.children[0].role") { value("MAIN") }
            jsonPath("$.children[1].renewable") { value(true) }
        }
    }

    @Test
    fun `the main guardian sees who else follows the child, the co-guardian sees neither`() {
        val main = parent("Ana Ferreira")
        val child = athlete(main, "Tomás")
        enroll(main, child)
        val co = parent("Rui Costa")
        link(child, co)

        mockMvc.get("/api/v1/parent/athletes/${child.id}") { header(HEADER, tokenService.issue(main.email)) }
            .andExpect {
                jsonPath("$.role") { value("MAIN") }
                jsonPath("$.coGuardians[0]") { value("Rui Costa") }
                jsonPath("$.enrollments[0].hasOriginal") { value(false) }
            }
        mockMvc.get("/api/v1/parent/athletes/${child.id}") { header(HEADER, tokenService.issue(co.email)) }
            .andExpect {
                status { isOk() }
                jsonPath("$.role") { value("CO") }
                jsonPath("$.coGuardians.length()") { value(0) }
            }
    }

    @Test
    fun `a co-guardian edits the child and the change is logged under their name`() {
        val main = parent("Ana Ferreira")
        val child = athlete(main, "Tomás")
        val co = parent("Rui Costa")
        link(child, co)

        mockMvc.put("/api/v1/parent/athletes/${child.id}") {
            header(HEADER, tokenService.issue(co.email))
            contentType = MediaType.APPLICATION_JSON
            content = """{"version":${child.version},"name":"Tomás Costa","birthDate":"2016-03-03","gender":"M"}"""
        }.andExpect { status { isNoContent() } }

        assertThat(athleteRepository.findById(child.id!!).get().name).isEqualTo("Tomás Costa")
        assertThat(changeLogRepository.findByParentIdOrderByCreatedAtDesc(co.id!!)).hasSize(1)
        assertThat(changeLogRepository.findByParentIdOrderByCreatedAtDesc(main.id!!)).isEmpty()
    }

    @Test
    fun `a child of the main guardian not shared with the co-guardian answers 404`() {
        val main = parent("Ana Ferreira")
        val co = parent("Rui Costa")
        link(athlete(main, "Tomás"), co)
        val other = athlete(main, "Inês")

        mockMvc.get("/api/v1/parent/athletes/${other.id}") { header(HEADER, tokenService.issue(co.email)) }
            .andExpect { status { isNotFound() } }
    }

    @Test
    fun `a co-guardian cannot renew or enrol the child`() {
        val main = parent("Ana Ferreira")
        val child = athlete(main, "Tomás")
        val co = parent("Rui Costa")
        link(child, co)

        mockMvc.get("/api/v1/enrollments/athletes/${child.id}/renewal") {
            header(HEADER, tokenService.issue(co.email))
        }.andExpect { status { is4xxClientError() } }
        mockMvc.get("/api/v1/enrollments/my-athletes") { header(HEADER, tokenService.issue(co.email)) }
            .andExpect { jsonPath("$.length()") { value(0) } }
    }

    private fun parent(name: String): Parent = parentRepository.saveAndFlush(
        Parent(name = name, email = "co-${System.nanoTime()}@test.com", relation = ParentRelation.PAI),
    )

    private fun athlete(parent: Parent, name: String): Athlete = athleteRepository.saveAndFlush(
        Athlete(name = name, birthDate = LocalDate.of(2016, 3, 3), gender = Gender.M, parent = parent),
    )

    private fun link(athlete: Athlete, parent: Parent) {
        coGuardianRepository.saveAndFlush(AthleteCoGuardian(athlete = athlete, parent = parent))
    }

    private fun enroll(parent: Parent, athlete: Athlete) {
        val activity = activityRepository.saveAndFlush(
            Activity(sport = "Futsal", level = "Sub-11", season = season, price = BigDecimal("30.00"), location = "P"),
        )
        val submission = submissionRepository.saveAndFlush(
            EnrollmentSubmission(athlete = athlete, parent = parent, season = season, consentCancel = true, consentData = true),
        )
        enrollmentRepository.saveAndFlush(
            Enrollment(submission = submission, athlete = athlete, activity = activity, status = EnrollmentStatus.ACTIVE),
        )
    }

    private companion object {
        const val HEADER = ParentVerificationTokenService.HEADER
    }
}
