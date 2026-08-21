package pt.adcca.controller

import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import java.math.BigDecimal
import java.time.LocalDate

class PublicEquipmentControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var athleteRepository: AthleteRepository

    @Autowired
    private lateinit var parentRepository: ParentRepository

    @Autowired
    private lateinit var activityRepository: ActivityRepository

    @Autowired
    private lateinit var enrollmentSubmissionRepository: EnrollmentSubmissionRepository

    @Test
    fun `Should return 404 when athlete does not exist`() {
        mockMvc.get("/api/v1/equipment/items") {
            param("athleteId", "00000000-0000-0000-0000-000000000000")
        }.andExpect {
            status { isNotFound() }
        }
    }

    @Test
    fun `Should return 400 when athlete has no active enrollments`() {
        val parent = parentRepository.save(
            Parent(
                name = "Equip Parent",
                email = "equip-parent-${System.nanoTime()}@test.com",
                relation = ParentRelation.MAE,
            ),
        )
        val athlete = athleteRepository.save(
            Athlete(
                name = "Equip Athlete",
                birthDate = LocalDate.of(2015, 5, 10),
                gender = Gender.M,
                parent = parent,
            ),
        )

        mockMvc.get("/api/v1/equipment/items") {
            param("athleteId", athlete.id.toString())
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should return equipment items for athlete with active enrollment`() {
        val parent = parentRepository.save(
            Parent(
                name = "Equip Parent 2",
                email = "equip-parent2-${System.nanoTime()}@test.com",
                relation = ParentRelation.PAI,
            ),
        )
        val athlete = athleteRepository.save(
            Athlete(
                name = "Equip Athlete 2",
                birthDate = LocalDate.of(2014, 3, 1),
                gender = Gender.F,
                parent = parent,
            ),
        )
        val activity = activityRepository.save(
            Activity(
                sport = "Futsal",
                level = "PETIZES",
                season = "2025/2026",
                price = BigDecimal("30.00"),
                location = "Pavilhão",
            ),
        )

        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = "2025/2026",
            consentCancel = true,
            consentData = true,
        )
        val enrollment = Enrollment(
            submission = submission,
            athlete = athlete,
            activity = activity,
        )
        submission.enrollments.add(enrollment)
        enrollmentSubmissionRepository.save(submission)

        mockMvc.get("/api/v1/equipment/items") {
            param("athleteId", athlete.id.toString())
        }.andExpect {
            status { isOk() }
            jsonPath("$.kits") { exists() }
            jsonPath("$.kitPrices") { exists() }
            jsonPath("$.extras") { isArray() }
        }
    }
}
