package pt.adcca.controller

import java.math.BigDecimal
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.post
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.ArchivedReason
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.service.ParentVerificationTokenService

/** A verified parent cancelling an enrollment: owned by the athlete's current parent, archives on the last. */
class ParentCancelIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc
    @Autowired private lateinit var tokenService: ParentVerificationTokenService
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var enrollmentRepository: EnrollmentRepository

    private val season = "2026/2027"

    @BeforeEach
    fun activeSeason() {
        seasonRepository.save(Season(name = season, isActive = true))
    }

    @Test
    fun `cancelling the last enrollment archives the athlete as the parent's doing`() {
        val athlete = athlete(parent("owner"))
        val enrollment = enroll(athlete, athlete.parent)

        cancel(enrollment, athlete.parent.email).andExpect { status { isNoContent() } }

        assertEquals(EnrollmentStatus.CANCELLED, enrollmentRepository.findById(enrollment.id!!).get().status)
        val archived = athleteRepository.findById(athlete.id!!).get()
        assertNotNull(archived.deletedAt)
        assertEquals(ArchivedReason.PARENT_REMOVED_ACTIVITIES, archived.archivedReason)
    }

    @Test
    fun `after a change of guardian only the current parent may cancel`() {
        val previous = parent("previous")
        val athlete = athlete(previous)
        val enrollment = enroll(athlete, previous)
        athlete.parent = parent("current")
        athleteRepository.saveAndFlush(athlete)

        cancel(enrollment, previous.email).andExpect { status { isForbidden() } }
        cancel(enrollment, athlete.parent.email).andExpect { status { isNoContent() } }
        assertNull(parentRepository.findById(previous.id!!).get().deletedAt)
    }

    private fun cancel(enrollment: Enrollment, email: String) =
        mockMvc.post("/api/v1/enrollments/parent-cancel") {
            header(ParentVerificationTokenService.HEADER, tokenService.issue(email))
            contentType = MediaType.APPLICATION_JSON
            content = """{"enrollmentId":"${enrollment.id}"}"""
        }

    private fun parent(prefix: String): Parent = parentRepository.saveAndFlush(
        Parent(name = prefix, email = "$prefix-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
    )

    private fun athlete(parent: Parent): Athlete = athleteRepository.saveAndFlush(
        Athlete(name = "A${System.nanoTime()}", birthDate = LocalDate.of(2016, 3, 1), gender = Gender.F, parent = parent),
    )

    private fun enroll(athlete: Athlete, parent: Parent): Enrollment {
        val activity = activityRepository.saveAndFlush(
            Activity(sport = "Futsal", level = "L${System.nanoTime()}", season = season, price = BigDecimal.TEN, location = "Pav"),
        )
        val submission = submissionRepository.saveAndFlush(
            EnrollmentSubmission(athlete = athlete, parent = parent, season = season, consentCancel = true, consentData = true),
        )
        return enrollmentRepository.saveAndFlush(
            Enrollment(submission = submission, athlete = athlete, activity = activity, status = EnrollmentStatus.ACTIVE),
        )
    }
}
