package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.doNothing
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.context.bean.override.mockito.MockitoBean
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.post
import pt.adcca.IntegrationTestBase
import pt.adcca.controller.dto.AthleteRequest
import pt.adcca.controller.dto.CreateEnrollmentRequest
import pt.adcca.controller.dto.ParentRequest
import pt.adcca.model.Activity
import pt.adcca.model.Level
import pt.adcca.model.enums.Location
import pt.adcca.model.enums.Sport
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.LevelRepository
import pt.adcca.service.CognitoService
import java.math.BigDecimal
import java.time.LocalDate

class EnrollmentControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Autowired
    private lateinit var activityRepository: ActivityRepository

    @Autowired
    private lateinit var levelRepository: LevelRepository

    @MockitoBean
    private lateinit var cognitoService: CognitoService

    @Test
    fun `Should create enrollment successfully`() {
        // Given
        doNothing().`when`(cognitoService).createParentAccount(any(), any(), any())

        val level = levelRepository.save(Level(
            sport = Sport.FUTSAL,
            name = "IT Enrollment Petizes",
            displayOrder = 1,
        ))
        val activity = activityRepository.save(Activity(
            code = "IT-ENR1",
            sport = Sport.FUTSAL,
            level = level,
            season = "2026/2027",
            price = BigDecimal("27.00"),
            location = Location.PAVILHAO,
        ))

        val request = CreateEnrollmentRequest(
            athlete = AthleteRequest(
                name = "Pedro Santos",
                birthDate = LocalDate.of(2016, 5, 20),
                gender = "M",
                schoolYear = "ANO_5",
                isCaldinhasStudent = true,
            ),
            parent = ParentRequest(
                name = "Ana Santos",
                email = "ana.santos@example.com",
                phone = "913456789",
                relation = "MAE",
                whatsAppConsent = true,
            ),
            activityIds = listOf(activity.id.toString()),
            hasSibling = false,
            isCoachChild = false,
            consentCancel = true,
            consentData = true,
            consentImage = true,
        )

        // When / Then
        mockMvc.post("/api/v1/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(request)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.submissionId") { exists() }
            jsonPath("$.enrollmentCount") { value(1) }
            jsonPath("$.athleteName") { value("Pedro Santos") }
        }
    }

    @Test
    fun `Should return 400 when no activities selected`() {
        // Given
        val request = CreateEnrollmentRequest(
            athlete = AthleteRequest(
                name = "Test Child",
                birthDate = LocalDate.of(2016, 1, 1),
                gender = "F",
                schoolYear = "ANO_4",
                isCaldinhasStudent = false,
            ),
            parent = ParentRequest(
                name = "Test Parent",
                email = "test@example.com",
                phone = "914567890",
                relation = "PAI",
                whatsAppConsent = false,
            ),
            activityIds = emptyList(),
            hasSibling = false,
            isCoachChild = false,
            consentCancel = true,
            consentData = true,
        )

        // When / Then
        mockMvc.post("/api/v1/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(request)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should return 400 when athlete name is missing`() {
        // Given
        val request = """
            {
                "athlete": {
                    "name": "",
                    "birthDate": "2016-01-01",
                    "gender": "M",
                    "schoolYear": "ANO_5",
                    "isCaldinhasStudent": true
                },
                "parent": {
                    "name": "Parent Name",
                    "email": "parent@example.com",
                    "phone": "915678901",
                    "relation": "PAI",
                    "whatsAppConsent": true
                },
                "activityIds": ["${java.util.UUID.randomUUID()}"],
                "hasSibling": false,
                "isCoachChild": false,
                "consentCancel": true,
                "consentData": true
            }
        """.trimIndent()

        // When / Then
        mockMvc.post("/api/v1/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = request
        }.andExpect {
            status { isBadRequest() }
        }
    }
}
