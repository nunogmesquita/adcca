package pt.adcca.controller

import java.math.BigDecimal
import java.time.LocalDate
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.EquipmentItem
import pt.adcca.model.EquipmentKitGroup
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.EquipmentItemRepository
import pt.adcca.repository.EquipmentKitGroupRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.service.ParentVerificationTokenService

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

    @Autowired
    private lateinit var equipmentItemRepository: EquipmentItemRepository

    @Autowired
    private lateinit var kitGroupRepository: EquipmentKitGroupRepository

    @Autowired
    private lateinit var parentVerificationTokenService: ParentVerificationTokenService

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
    fun `Should return the kit of the athlete's activity and every item to buy on its own`() {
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
        val shirt = createItem()
        val kit = kitGroupRepository.save(
            EquipmentKitGroup("IT Kit ${System.nanoTime()}", BigDecimal("20.00"), mutableSetOf(shirt)),
        )
        enroll(athlete, parent, kit)

        mockMvc.get("/api/v1/equipment/items") {
            param("athleteId", athlete.id.toString())
        }.andExpect {
            status { isOk() }
            jsonPath("$.kits.length()") { value(1) }
            jsonPath("$.kits[0].name") { value(kit.name) }
            jsonPath("$.kits[0].price") { value(20.0) }
            jsonPath("$.kits[0].items[0].id") { value(shirt.id.toString()) }
            // The shirt belongs to a kit, and is still offered on its own.
            jsonPath("$.extras[?(@.id == '${shirt.id}')]") { isNotEmpty() }
        }
    }

    @Test
    fun `Should create a kit order for the verified parent`() {
        val (parent, athlete) = createParentWithAthlete("kit")
        val shirt = createItem()
        val kit = kitGroupRepository.save(
            EquipmentKitGroup("IT Kit ${System.nanoTime()}", BigDecimal("9.00"), mutableSetOf(shirt)),
        )
        val token = parentVerificationTokenService.issue(parent.email)

        mockMvc.post("/api/v1/equipment/orders") {
            headers { set("X-Parent-Verification", token) }
            contentType = MediaType.APPLICATION_JSON
            content = """{"athleteId":"${athlete.id}","kits":[{"kitName":"${kit.name}"}]}"""
        }.andExpect {
            status { isCreated() }
            jsonPath("$.totalAmount") { value(9.0) }
            jsonPath("$.kits[0].group") { value(kit.name) }
            jsonPath("$.items[0].kitGroup") { value(kit.name) }
        }
    }

    private fun enroll(athlete: Athlete, parent: Parent, kit: EquipmentKitGroup) {
        val activity = activityRepository.save(
            Activity(
                sport = "Futsal",
                level = "PETIZES",
                season = "2025/2026",
                price = BigDecimal("30.00"),
                location = "Pavilhão",
                kit = kit,
            ),
        )
        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = "2025/2026",
            consentCancel = true,
            consentData = true,
        )
        submission.enrollments.add(Enrollment(submission = submission, athlete = athlete, activity = activity))
        enrollmentSubmissionRepository.save(submission)
    }

    @Test
    fun `Should reject order submission without a verification token`() {
        val athlete = createParentWithAthlete("no-token").second
        val item = createItem()

        mockMvc.post("/api/v1/equipment/orders") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"athleteId":"${athlete.id}","items":[{"itemId":"${item.id}","quantity":1}]}"""
        }.andExpect {
            status { isForbidden() }
        }
    }

    @Test
    fun `Should reject order submission when the token owner does not own the athlete`() {
        val athlete = createParentWithAthlete("owner").second
        val item = createItem()
        val foreignToken = parentVerificationTokenService.issue("someone-else@test.com")

        mockMvc.post("/api/v1/equipment/orders") {
            headers { set("X-Parent-Verification", foreignToken) }
            contentType = MediaType.APPLICATION_JSON
            content = """{"athleteId":"${athlete.id}","items":[{"itemId":"${item.id}","quantity":1}]}"""
        }.andExpect {
            status { isForbidden() }
        }
    }

    @Test
    fun `Should create order when the verified parent owns the athlete`() {
        val (parent, athlete) = createParentWithAthlete("creates")
        val item = createItem()
        val token = parentVerificationTokenService.issue(parent.email)

        mockMvc.post("/api/v1/equipment/orders") {
            headers { set("X-Parent-Verification", token) }
            contentType = MediaType.APPLICATION_JSON
            content = """{"athleteId":"${athlete.id}","items":[{"itemId":"${item.id}","quantity":2}]}"""
        }.andExpect {
            status { isCreated() }
            jsonPath("$.athleteId") { value(athlete.id.toString()) }
            jsonPath("$.parentName") { value(parent.name) }
            jsonPath("$.items[0].quantity") { value(2) }
            jsonPath("$.status") { value("PENDING") }
        }
    }

    private fun createParentWithAthlete(suffix: String): Pair<Parent, Athlete> {
        val parent = parentRepository.save(
            Parent(
                name = "Order Parent $suffix",
                email = "order-$suffix-${System.nanoTime()}@test.com",
                relation = ParentRelation.MAE,
            ),
        )
        val athlete = athleteRepository.save(
            Athlete(
                name = "Order Athlete $suffix",
                birthDate = LocalDate.of(2015, 1, 1),
                gender = Gender.M,
                parent = parent,
            ),
        )
        return parent to athlete
    }

    private fun createItem(): EquipmentItem =
        equipmentItemRepository.save(
            EquipmentItem(
                name = "Test Item ${System.nanoTime()}",
                category = "EXTRA",
                price = BigDecimal("12.50"),
                availableSizes = null,
            ),
        )
}
