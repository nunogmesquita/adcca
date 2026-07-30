package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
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
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.EquipmentItemRepository
import pt.adcca.repository.ParentRepository
import java.math.BigDecimal
import java.time.LocalDate

class EquipmentControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Autowired
    private lateinit var equipmentItemRepository: EquipmentItemRepository

    @Autowired
    private lateinit var parentRepository: ParentRepository

    @Autowired
    private lateinit var athleteRepository: AthleteRepository

    @Autowired
    private lateinit var activityRepository: ActivityRepository

    @Autowired
    private lateinit var enrollmentRepository: EnrollmentRepository

    @Autowired
    private lateinit var enrollmentSubmissionRepository: EnrollmentSubmissionRepository

    private lateinit var testAthleteId: String

    @BeforeEach
    fun setup() {
        // Create athlete with active enrollment for order tests
        val parent = parentRepository.save(
            Parent(
                name = "Equip Parent",
                email = "equip-${System.nanoTime()}@test.com",
                relation = ParentRelation.MAE,
            ),
        )
        val athlete = athleteRepository.save(
            Athlete(
                name = "Equip Athlete",
                birthDate = LocalDate.of(2015, 3, 10),
                gender = Gender.M,
                isCaldinhasStudent = true,
                parent = parent,
            ),
        )
        testAthleteId = athlete.id.toString()

        var activity = activityRepository.findBySeasonAndSportAndLevel("2026/2027", "Futsal", "PETIZES")
            .firstOrNull()
        if (activity == null) {
            activity = activityRepository.save(
                Activity(
                    sport = "Futsal", level = "PETIZES", season = "2026/2027",
                    price = BigDecimal("30.00"), location = "Pavilhão",
                ),
            )
        }

        val submission = enrollmentSubmissionRepository.save(
            EnrollmentSubmission(
                athlete = athlete, parent = parent, season = "2026/2027",
                consentCancel = true, consentData = true,
            ),
        )
        enrollmentRepository.save(
            Enrollment(submission = submission, athlete = athlete, activity = activity),
        )
    }

    @Test
    fun `GET items returns seeded catalog`() {
        mockMvc.get("/api/v1/admin/equipment/items")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(org.hamcrest.Matchers.greaterThanOrEqualTo(10)) }
                jsonPath("$[0].name") { exists() }
                jsonPath("$[0].price") { exists() }
            }
    }

    @Test
    fun `PUT updates item price`() {
        val items = equipmentItemRepository.findAllByOrderBySortOrderAsc()
        val item = items.first()

        mockMvc.put("/api/v1/admin/equipment/items/${item.id}/price") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("price" to 99.99))
        }.andExpect {
            status { isOk() }
            jsonPath("$.price") { value(99.99) }
        }
    }

    @Test
    fun `POST creates equipment order`() {
        val items = equipmentItemRepository.findAllByOrderBySortOrderAsc()
        val item = items.first()

        val body = mapOf(
            "athleteId" to testAthleteId,
            "items" to listOf(mapOf("itemId" to item.id.toString(), "quantity" to 1, "size" to "M")),
        )

        mockMvc.post("/api/v1/admin/equipment/orders") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.athleteId") { value(testAthleteId) }
            jsonPath("$.totalAmount") { exists() }
            jsonPath("$.billingMonth") { exists() }
            jsonPath("$.status") { value("PENDING") }
        }
    }

    @Test
    fun `POST order returns 400 when athlete not enrolled`() {
        val parent = parentRepository.save(
            Parent(
                name = "No Enroll Parent",
                email = "noenroll-${System.nanoTime()}@test.com",
                relation = ParentRelation.PAI,
            ),
        )
        val athlete = athleteRepository.save(
            Athlete(
                name = "No Enroll Athlete",
                birthDate = LocalDate.of(2016, 1, 1),
                gender = Gender.F,
                isCaldinhasStudent = false,
                parent = parent,
            ),
        )
        val items = equipmentItemRepository.findAllByOrderBySortOrderAsc()
        val body = mapOf(
            "athleteId" to athlete.id.toString(),
            "items" to listOf(mapOf("itemId" to items.first().id.toString(), "quantity" to 1)),
        )

        mockMvc.post("/api/v1/admin/equipment/orders") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `GET orders by athlete`() {
        mockMvc.get("/api/v1/admin/equipment/orders?athleteId=$testAthleteId")
            .andExpect {
                status { isOk() }
                jsonPath("$") { isArray() }
            }
    }
}
