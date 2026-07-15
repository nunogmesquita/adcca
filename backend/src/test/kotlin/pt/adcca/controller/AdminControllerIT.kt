package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Level
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.Location
import pt.adcca.model.enums.ParentRelation
import pt.adcca.model.enums.Sport
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.LevelRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import java.math.BigDecimal
import java.time.LocalDate

class AdminControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var seasonRepository: SeasonRepository

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var activityRepository: ActivityRepository

    @Autowired
    private lateinit var levelRepository: LevelRepository

    @Autowired
    private lateinit var parentRepository: ParentRepository

    @Autowired
    private lateinit var athleteRepository: AthleteRepository

    @Autowired
    private lateinit var enrollmentSubmissionRepository: EnrollmentSubmissionRepository

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @BeforeEach
    fun setupSeason() {
        if (seasonRepository.findByName("2026/2027").isEmpty) {
            seasonRepository.save(Season(name = "2026/2027", isActive = true))
        }
    }

    @Test
    fun `Should return activities list for admin`() {
        // Given
        val level = levelRepository.save(Level(
            sport = Sport.VOLEIBOL,
            name = "IT Admin Minis",
            groupKey = "MINIS",
            displayOrder = 1,
        ))
        activityRepository.save(Activity(
            code = "IT-ADM1",
            sport = Sport.VOLEIBOL,
            level = level,
            season = "2026/2027",
            price = BigDecimal("27.00"),
            location = Location.PAVILHAO,
        ))

        // When / Then
        mockMvc.get("/api/v1/admin/activities")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.code == 'IT-ADM1')]") { exists() }
                jsonPath("$[?(@.code == 'IT-ADM1')].sport") { value("Voleibol") }
            }
    }

    @Test
    fun `Should return enrollments list for admin`() {
        // When / Then
        mockMvc.get("/api/v1/admin/enrollments")
            .andExpect {
                status { isOk() }
                jsonPath("$") { isArray() }
            }
    }

    @Test
    fun `Should return single activity by ID`() {
        // Given
        val level = levelRepository.save(Level(
            sport = Sport.XADREZ,
            name = "IT Admin Xadrez",
            groupKey = "XADREZ",
            displayOrder = 1,
        ))
        val activity = activityRepository.save(Activity(
            code = "IT-ADM2",
            sport = Sport.XADREZ,
            level = level,
            season = "2026/2027",
            price = BigDecimal("25.00"),
            location = Location.SALA_XADREZ,
        ))

        // When / Then
        mockMvc.get("/api/v1/admin/activities/${activity.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.code") { value("IT-ADM2") }
                jsonPath("$.sport") { value("Xadrez") }
            }
    }

    @Test
    fun `Should return 404 for unknown activity ID`() {
        // When / Then
        mockMvc.get("/api/v1/admin/activities/00000000-0000-0000-0000-000000000000")
            .andExpect {
                status { isNotFound() }
            }
    }

    // --- Admin Enrollment CRUD Integration Tests ---

    @Test
    fun `Should create enrollment via admin endpoint`() {
        // Given
        val requestBody = mapOf(
            "athlete" to mapOf(
                "name" to "IT Atleta Teste",
                "birthDate" to "2016-05-20",
                "gender" to "F",
                "schoolYear" to "ANO_5",
                "isCaldinhasStudent" to true,
            ),
            "parent" to mapOf(
                "name" to "IT Pai Teste",
                "email" to "it-pai-${System.nanoTime()}@example.com",
                "phone" to "912000001",
                "relation" to "PAI",
                "whatsAppConsent" to false,
            ),
            "selections" to listOf(
                mapOf("sport" to "FUTSAL", "levelGroup" to "PETIZES"),
            ),
            "hasSibling" to false,
            "isCoachChild" to false,
            "observations" to "Criado via IT",
        )

        // When / Then
        mockMvc.post("/api/v1/admin/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(requestBody)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.id") { exists() }
            jsonPath("$.athlete.name") { value("IT Atleta Teste") }
            jsonPath("$.parentName") { value("IT Pai Teste") }
            jsonPath("$.season") { value("2026/2027") }
            jsonPath("$.selections.length()") { value(1) }
            jsonPath("$.selections[0].sport") { value("Futsal") }
            jsonPath("$.selections[0].levelGroup") { value("PETIZES") }
        }
    }

    @Test
    fun `Should create enrollment with multiple selections`() {
        // Given
        val requestBody = mapOf(
            "athlete" to mapOf(
                "name" to "IT Multi Atleta",
                "birthDate" to "2015-01-15",
                "gender" to "M",
                "schoolYear" to "ANO_6",
                "isCaldinhasStudent" to false,
            ),
            "parent" to mapOf(
                "name" to "IT Multi Pai",
                "email" to "it-multi-${System.nanoTime()}@example.com",
                "phone" to "913000002",
                "relation" to "MAE",
                "whatsAppConsent" to true,
            ),
            "selections" to listOf(
                mapOf("sport" to "FUTSAL", "levelGroup" to "PETIZES"),
                mapOf("sport" to "XADREZ", "levelGroup" to "INICIACAO"),
            ),
            "hasSibling" to true,
            "isCoachChild" to false,
        )

        // When / Then
        mockMvc.post("/api/v1/admin/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(requestBody)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.selections.length()") { value(2) }
            jsonPath("$.hasSibling") { value(true) }
        }
    }

    @Test
    fun `Should return 400 when creating enrollment with invalid sport`() {
        // Given
        val requestBody = mapOf(
            "athlete" to mapOf(
                "name" to "IT Bad Sport",
                "birthDate" to "2016-06-01",
                "gender" to "M",
                "schoolYear" to "ANO_3",
                "isCaldinhasStudent" to false,
            ),
            "parent" to mapOf(
                "name" to "IT Bad Parent",
                "email" to "it-bad-${System.nanoTime()}@example.com",
                "phone" to "914000003",
                "relation" to "TUTOR",
                "whatsAppConsent" to false,
            ),
            "selections" to listOf(
                mapOf("sport" to "INVALID_SPORT", "levelGroup" to "TEST"),
            ),
            "hasSibling" to false,
            "isCoachChild" to false,
        )

        // When / Then
        mockMvc.post("/api/v1/admin/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(requestBody)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should return 400 when creating enrollment with empty selections`() {
        // Given
        val requestBody = mapOf(
            "athlete" to mapOf(
                "name" to "IT Empty Sel",
                "birthDate" to "2016-06-01",
                "gender" to "F",
                "schoolYear" to "ANO_2",
                "isCaldinhasStudent" to false,
            ),
            "parent" to mapOf(
                "name" to "IT Empty Parent",
                "email" to "it-empty-${System.nanoTime()}@example.com",
                "phone" to "915000004",
                "relation" to "MAE",
                "whatsAppConsent" to false,
            ),
            "selections" to emptyList<Any>(),
            "hasSibling" to false,
            "isCoachChild" to false,
        )

        // When / Then
        mockMvc.post("/api/v1/admin/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(requestBody)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should update enrollment via admin endpoint`() {
        // Given — create an enrollment first
        val parent = parentRepository.save(Parent(
            name = "IT Update Parent",
            email = "it-update-${System.nanoTime()}@example.com",
            phone = "916000005",
            relation = ParentRelation.PAI,
            whatsAppConsent = false,
        ))
        val athlete = athleteRepository.save(Athlete(
            name = "IT Update Atleta",
            birthDate = LocalDate.of(2017, 4, 10),
            gender = Gender.M,
            schoolYear = "ANO_3",
            isCaldinhasStudent = true,
            parent = parent,
        ))
        val submission = enrollmentSubmissionRepository.save(EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = "2026/2027",
            hasSibling = false,
            isCoachChild = false,
            consentCancel = true,
            consentData = true,
        ))

        val updateBody = mapOf(
            "athlete" to mapOf(
                "name" to "IT Updated Atleta Name",
                "birthDate" to "2017-04-10",
                "gender" to "M",
                "schoolYear" to "ANO_4",
                "isCaldinhasStudent" to false,
            ),
            "parent" to mapOf(
                "name" to "IT Updated Parent Name",
                "email" to parent.email,
                "phone" to "917000006",
                "relation" to "MAE",
                "whatsAppConsent" to true,
            ),
            "selections" to listOf(
                mapOf("sport" to "VOLEIBOL", "levelGroup" to "MINIS"),
            ),
            "hasSibling" to true,
            "isCoachChild" to true,
        )

        // When / Then
        mockMvc.put("/api/v1/admin/enrollments/${submission.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isOk() }
            jsonPath("$.athlete.name") { value("IT Updated Atleta Name") }
            jsonPath("$.parentName") { value("IT Updated Parent Name") }
            jsonPath("$.hasSibling") { value(true) }
            jsonPath("$.selections.length()") { value(1) }
            jsonPath("$.selections[0].sport") { value("Voleibol") }
        }
    }

    @Test
    fun `Should return 404 when updating non-existent enrollment`() {
        // Given
        val updateBody = mapOf(
            "athlete" to mapOf(
                "name" to "Ghost",
                "birthDate" to "2016-01-01",
                "gender" to "M",
                "isCaldinhasStudent" to false,
            ),
            "parent" to mapOf(
                "name" to "Ghost Parent",
                "email" to "ghost@example.com",
                "phone" to "918000007",
                "relation" to "PAI",
                "whatsAppConsent" to false,
            ),
            "selections" to listOf(
                mapOf("sport" to "FUTSAL", "levelGroup" to "PETIZES"),
            ),
            "hasSibling" to false,
            "isCoachChild" to false,
        )

        // When / Then
        mockMvc.put("/api/v1/admin/enrollments/00000000-0000-0000-0000-000000000000") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isNotFound() }
        }
    }

    @Test
    fun `Should delete enrollment via admin endpoint`() {
        // Given
        val parent = parentRepository.save(Parent(
            name = "IT Delete Parent",
            email = "it-delete-${System.nanoTime()}@example.com",
            phone = "919000008",
            relation = ParentRelation.MAE,
            whatsAppConsent = false,
        ))
        val athlete = athleteRepository.save(Athlete(
            name = "IT Delete Atleta",
            birthDate = LocalDate.of(2018, 8, 22),
            gender = Gender.F,
            schoolYear = "ANO_1",
            isCaldinhasStudent = false,
            parent = parent,
        ))
        val submission = enrollmentSubmissionRepository.save(EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = "2026/2027",
            hasSibling = false,
            isCoachChild = false,
            consentCancel = true,
            consentData = true,
        ))

        // When / Then
        mockMvc.delete("/api/v1/admin/enrollments/${submission.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.deleted") { value(true) }
                jsonPath("$.message") { value("Inscrição eliminada com sucesso") }
            }

        // Verify it's gone
        mockMvc.get("/api/v1/admin/enrollments")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.id == '${submission.id}')]") { doesNotExist() }
            }
    }

    @Test
    fun `Should return 404 when deleting non-existent enrollment`() {
        // When / Then
        mockMvc.delete("/api/v1/admin/enrollments/00000000-0000-0000-0000-000000000000")
            .andExpect {
                status { isNotFound() }
            }
    }
}
