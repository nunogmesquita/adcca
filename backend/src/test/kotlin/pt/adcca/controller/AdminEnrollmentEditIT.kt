package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import java.math.BigDecimal
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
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

/** An admin's edit of an enrolment that already has an activity. */
class AdminEnrollmentEditIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc
    @Autowired private lateinit var objectMapper: ObjectMapper
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var enrollmentRepository: EnrollmentRepository

    private lateinit var parent: Parent
    private lateinit var submission: EnrollmentSubmission
    private lateinit var futsal: Enrollment

    @BeforeEach
    fun setup() {
        seasonRepository.save(Season(name = "2026/2027", isActive = true))
        val petizes = activity("Futsal", "PETIZES")
        activity("Voleibol", "MINIS")
        parent = parentRepository.save(
            Parent(
                name = "Marta Costa",
                email = "marta@example.com",
                phone = "912345678",
                relation = ParentRelation.MAE,
            ),
        )
        val athlete = athleteRepository.save(
            Athlete(
                name = "Rui Costa",
                birthDate = LocalDate.of(2017, 4, 10),
                gender = Gender.M,
                parent = parent,
            ),
        )
        submission = submissionRepository.save(
            EnrollmentSubmission(athlete = athlete, parent = parent, season = "2026/2027"),
        )
        futsal = enrollmentRepository.save(
            Enrollment(
                submission = submission,
                athlete = athlete,
                activity = petizes,
                effectiveStartDate = LocalDate.of(2026, 9, 1),
                feeOverrideAmount = BigDecimal("12.00"),
            ),
        )
    }

    @Test
    fun `an edit that keeps the activity saves the rest and leaves the enrolment as it was`() {
        edit("Futsal" to "PETIZES").andExpect {
            status { isOk() }
            jsonPath("$.athlete.city") { value("Santo Tirso") }
        }

        val kept = enrollments().single()
        assertEquals(futsal.id, kept.id)
        assertEquals(LocalDate.of(2026, 9, 1), kept.effectiveStartDate)
        assertEquals(BigDecimal("12.00"), kept.feeOverrideAmount)
    }

    @Test
    fun `an edit can add an activity, and then leave the first one out`() {
        edit("Futsal" to "PETIZES", "Voleibol" to "MINIS").andExpect { status { isOk() } }
        assertEquals(setOf("Futsal", "Voleibol"), sports())
        assertEquals(futsal.id, enrollments().single { it.id == futsal.id }.id)

        edit("Voleibol" to "MINIS").andExpect { status { isOk() } }
        assertEquals(setOf("Voleibol"), sports())
        assertNotEquals(futsal.id, enrollments().single().id)
    }

    private fun edit(vararg selections: Pair<String, String>) =
        mockMvc.put("/api/v1/admin/enrollments/${submission.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(
                mapOf(
                    "athlete" to mapOf(
                        "name" to "Rui Costa",
                        "birthDate" to "2017-04-10",
                        "gender" to "M",
                        "city" to "Santo Tirso",
                    ),
                    "parent" to mapOf(
                        "name" to parent.name,
                        "email" to parent.email,
                        "phone" to parent.phone,
                        "relation" to "MAE",
                    ),
                    "selections" to selections.map { (sport, level) -> mapOf("sport" to sport, "level" to level) },
                ),
            )
        }

    private fun enrollments() = enrollmentRepository.findAll().filter { it.submission.id == submission.id }

    private fun sports() = activityRepository.findAll()
        .filter { a -> enrollments().any { it.activity.id == a.id } }
        .map { it.sport }
        .toSet()

    private fun activity(sport: String, level: String) = activityRepository.save(
        Activity(
            sport = sport,
            level = level,
            season = "2026/2027",
            price = BigDecimal("30.00"),
            location = "Pavilhão",
            birthYears = (2005..2020).toList(),
            program = "Regular",
        ),
    )
}
