package pt.adcca.controller

import java.math.BigDecimal
import java.time.LocalDate
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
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

/** An activity's monthly fee fixed by the admin, as the athlete's page and the guardian's read it. */
class FeeOverrideIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var enrollmentRepository: EnrollmentRepository

    private val season = "2026/2027"

    private fun enroll(parent: Parent): Enrollment {
        seasonRepository.saveAndFlush(Season(name = season, isActive = true))
        val athlete = athleteRepository.save(
            Athlete(name = "Tiago", birthDate = LocalDate.of(2016, 3, 15), gender = Gender.M, parent = parent),
        )
        val activity = activityRepository.save(
            Activity(
                sport = "Futsal",
                level = "PETIZES",
                season = season,
                price = BigDecimal("30.00"),
                location = "Pavilhão",
                startDate = LocalDate.of(2026, 9, 1),
            ),
        )
        val submission = submissionRepository.save(
            EnrollmentSubmission(
                athlete = athlete,
                parent = parent,
                season = season,
                consentCancel = true,
                consentData = true,
            ),
        )
        return enrollmentRepository.save(
            Enrollment(
                submission = submission,
                athlete = athlete,
                activity = activity,
                effectiveStartDate = LocalDate.of(2026, 9, 1),
            ),
        )
    }

    @Test
    fun `an activity's fixed fee shows as fixed, with its reason, until it is taken away`() {
        val parent = parentRepository.save(
            Parent(name = "Ana Mãe", email = "fixed-fee@test.com", relation = ParentRelation.MAE),
        )
        val enrollment = enroll(parent)
        val override = "/api/v1/admin/enrollments/${enrollment.id}/fee-override"

        mockMvc.put(override) {
            contentType = MediaType.APPLICATION_JSON
            content = """{"amount":12.5,"note":"Acordo"}"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.enrollments[0].feeBreakdown.isOverridden") { value(true) }
            jsonPath("$.enrollments[0].feeBreakdown.overrideNote") { value("Acordo") }
            jsonPath("$.enrollments[0].feeBreakdown.totalMonthlyFee") { value(12.5) }
        }
        mockMvc.get("/api/v1/admin/parents/${parent.id}").andExpect {
            jsonPath("$.athletes[0].enrollmentFees[0].isOverridden") { value(true) }
            jsonPath("$.athletes[0].enrollmentFees[0].overrideNote") { value("Acordo") }
        }

        mockMvc.delete(override).andExpect {
            status { isOk() }
            jsonPath("$.enrollments[0].feeBreakdown.isOverridden") { value(false) }
            jsonPath("$.enrollments[0].feeBreakdown.totalMonthlyFee") { value(30) }
        }
        mockMvc.get("/api/v1/admin/parents/${parent.id}").andExpect {
            jsonPath("$.athletes[0].enrollmentFees[0].isOverridden") { value(false) }
        }
    }
}
