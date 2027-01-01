package pt.adcca.controller

import java.math.BigDecimal
import java.time.LocalDate
import org.hamcrest.Matchers.containsString
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.mockito.kotlin.whenever
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.context.bean.override.mockito.MockitoBean
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.post
import pt.adcca.IntegrationTestBase
import pt.adcca.controller.dto.ActivitySelectionRequest
import pt.adcca.controller.dto.AthleteRequest
import pt.adcca.controller.dto.CreateEnrollmentRequest
import pt.adcca.controller.dto.ParentRequest
import pt.adcca.error.Messages
import pt.adcca.model.Activity
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.service.ParentVerificationTokenService
import pt.adcca.service.SettingsService

class EnrollmentControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var seasonRepository: SeasonRepository

    @Autowired
    private lateinit var activityRepository: ActivityRepository

    @Autowired
    private lateinit var parentRepository: ParentRepository

    @Autowired
    private lateinit var tokenService: ParentVerificationTokenService

    @Autowired
    private lateinit var submissionRepository: pt.adcca.repository.EnrollmentSubmissionRepository

    @Autowired
    private lateinit var athleteRepository: pt.adcca.repository.AthleteRepository

    // Payment day 31: a sign-up is billed at once only when the tests run on a 31st.
    @MockitoBean
    private lateinit var settingsService: SettingsService

    @BeforeEach
    fun setupSeason() {
        whenever(settingsService.getSettings())
            .thenReturn(AssociationSettings(paymentDayOfMonth = 31))
        seasonRepository.saveAndFlush(Season(name = "2026/2027", isActive = true))
        activityRepository.save(
            Activity(
                sport = "Futsal",
                level = "PETIZES",
                season = "2026/2027",
                schedule = emptyList(),
                price = BigDecimal("30.00"),
                location = "Pavilhão",
                program = "Regular",
                birthYears = listOf(2016, 2017),
                schoolYears = listOf("ANO_4", "ANO_5"),
            ),
        )
    }

    @Test
    fun `Should create enrollment successfully`() {
        // Given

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
                email = "ana.santos.enr@example.com",
                phone = "913456789",
                relation = "MAE",
                whatsAppConsent = true,
            ),
            selections = listOf(ActivitySelectionRequest(sport = "Futsal", level = "PETIZES")),
            isCoachChild = false,
            consentCancel = true,
            consentData = true,
            consentImage = true,
        )

        // When / Then
        mockMvc.post("/api/v1/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(request)
            header(ParentVerificationTokenService.HEADER, tokenService.issue(request.parent.email))
        }.andExpect {
            status { isCreated() }
            jsonPath("$.submissionId") { exists() }
            jsonPath("$.enrollmentCount") { value(1) }
            jsonPath("$.athleteName") { value("Pedro Santos") }
        }
        org.junit.jupiter.api.Assertions.assertEquals(
            true,
            athleteRepository.findAll().single { it.name == "Pedro Santos" }.imageConsent,
        )
    }

    @Test
    fun `Should return 400 when no selections provided`() {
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
                email = "test.enr@example.com",
                phone = "914567890",
                relation = "PAI",
                whatsAppConsent = false,
            ),
            selections = emptyList(),
            isCoachChild = false,
            consentCancel = true,
            consentData = true,
        )

        // When / Then
        mockMvc.post("/api/v1/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(request)
            header(ParentVerificationTokenService.HEADER, tokenService.issue(request.parent.email))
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
                    "email": "parent.enr@example.com",
                    "phone": "915678901",
                    "relation": "PAI",
                    "whatsAppConsent": true
                },
                "selections": [{"sport": "Futsal", "level": "PETIZES"}],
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

    @Test
    fun `Should return 400 when athlete CC is invalid`() {
        // Given

        val request = CreateEnrollmentRequest(
            athlete = AthleteRequest(
                name = "Test Child",
                birthDate = LocalDate.of(2016, 1, 1),
                gender = "M",
                schoolYear = "ANO_5",
                cc = "12345678ZZ9", // invalid: only 3 chars after digits
                isCaldinhasStudent = false,
            ),
            parent = ParentRequest(
                name = "Test Parent",
                email = "test.cc@example.com",
                phone = "916000001",
                relation = "PAI",
                whatsAppConsent = false,
            ),
            selections = listOf(ActivitySelectionRequest(sport = "Futsal", level = "PETIZES")),
            isCoachChild = false,
            consentCancel = true,
            consentData = true,
        )

        // When / Then
        mockMvc.post("/api/v1/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(request)
            header(ParentVerificationTokenService.HEADER, tokenService.issue(request.parent.email))
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should create enrollment with parent ccValidity`() {
        // Given

        val request = CreateEnrollmentRequest(
            athlete = AthleteRequest(
                name = "Pedro CC Validity",
                birthDate = LocalDate.of(2016, 5, 20),
                gender = "M",
                schoolYear = "ANO_5",
                isCaldinhasStudent = true,
            ),
            parent = ParentRequest(
                name = "Ana CC Validity",
                email = "ana.ccvalidity.enr@example.com",
                phone = "913456700",
                cc = "12345678ZZ91",
                ccValidity = LocalDate.of(2030, 12, 31),
                relation = "MAE",
                whatsAppConsent = true,
            ),
            selections = listOf(ActivitySelectionRequest(sport = "Futsal", level = "PETIZES")),
            isCoachChild = false,
            consentCancel = true,
            consentData = true,
            consentImage = true,
        )

        // When / Then
        mockMvc.post("/api/v1/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(request)
            header(ParentVerificationTokenService.HEADER, tokenService.issue(request.parent.email))
        }.andExpect {
            status { isCreated() }
            jsonPath("$.submissionId") { exists() }
            jsonPath("$.athleteName") { value("Pedro CC Validity") }
        }
    }

    @Test
    fun `a parent who says the child is a coach's waits for the admin to confirm it`() {
        val request = CreateEnrollmentRequest(
            athlete = AthleteRequest(
                name = "Filho de Treinador",
                birthDate = LocalDate.of(2016, 5, 20),
                gender = "M",
                schoolYear = "ANO_5",
                isCaldinhasStudent = true,
            ),
            parent = ParentRequest(
                name = "Ana Santos",
                email = "coach-child-answer.enr@example.com",
                phone = "913456789",
                relation = "MAE",
                whatsAppConsent = true,
            ),
            selections = listOf(ActivitySelectionRequest(sport = "Futsal", level = "PETIZES")),
            isCoachChild = true,
            consentCancel = true,
            consentData = true,
        )

        mockMvc.post("/api/v1/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(request)
            header(ParentVerificationTokenService.HEADER, tokenService.issue(request.parent.email))
        }.andExpect { status { isCreated() } }

        val athlete = athleteRepository.findAll().single { it.name == "Filho de Treinador" }
        assertEquals(true, athlete.coachChildClaimPending)
        assertEquals(true, athlete.isCaldinhasStudent)
    }

    @Test
    fun `Should return whatsappLinks when activities have links configured`() {
        // Given

        val suffix = System.nanoTime()
        activityRepository.saveAndFlush(
            Activity(
                sport = "Voleibol",
                level = "WA-IT-$suffix",
                season = "2026/2027",
                schedule = emptyList(),
                price = BigDecimal("28.00"),
                location = "Pavilhão",
                program = "Regular",
                birthYears = listOf(2015, 2016),
                schoolYears = listOf("ANO_5"),
            ).apply {
                whatsappGroupLink = "https://chat.whatsapp.com/voleibol123"
            },
        )

        val request = CreateEnrollmentRequest(
            athlete = AthleteRequest(
                name = "WA Athlete $suffix",
                birthDate = LocalDate.of(2016, 3, 15),
                gender = "F",
                schoolYear = "ANO_5",
                isCaldinhasStudent = false,
            ),
            parent = ParentRequest(
                name = "WA Parent $suffix",
                email = "wa-parent-$suffix@example.com",
                phone = "916789012",
                relation = "MAE",
                whatsAppConsent = true,
            ),
            selections = listOf(ActivitySelectionRequest(sport = "Voleibol", level = "WA-IT-$suffix")),
            isCoachChild = false,
            consentCancel = true,
            consentData = true,
        )

        // When / Then
        mockMvc.post("/api/v1/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(request)
            header(ParentVerificationTokenService.HEADER, tokenService.issue(request.parent.email))
        }.andExpect {
            status { isCreated() }
            jsonPath("$.whatsappLinks") { isArray() }
            jsonPath("$.whatsappLinks.length()") { value(1) }
            jsonPath("$.whatsappLinks[0].sport") { value("Voleibol") }
            jsonPath("$.whatsappLinks[0].level") { value("WA-IT-$suffix") }
            jsonPath("$.whatsappLinks[0].link") { value("https://chat.whatsapp.com/voleibol123") }
        }
    }

    @Test
    fun `Should return calendarLinks when activities have links configured`() {
        // Given

        val suffix = System.nanoTime()
        activityRepository.saveAndFlush(
            Activity(
                sport = "Voleibol",
                level = "CAL-IT-$suffix",
                season = "2026/2027",
                schedule = emptyList(),
                price = BigDecimal("28.00"),
                location = "Pavilhão",
                program = "Regular",
                birthYears = listOf(2015, 2016),
                schoolYears = listOf("ANO_5"),
            ).apply {
                googleCalendarLink = "https://calendar.google.com/voleibol123"
            },
        )

        val request = CreateEnrollmentRequest(
            athlete = AthleteRequest(
                name = "CAL Athlete $suffix",
                birthDate = LocalDate.of(2016, 3, 15),
                gender = "F",
                schoolYear = "ANO_5",
                isCaldinhasStudent = false,
            ),
            parent = ParentRequest(
                name = "CAL Parent $suffix",
                email = "cal-parent-$suffix@example.com",
                phone = "916789012",
                relation = "MAE",
                whatsAppConsent = true,
            ),
            selections = listOf(ActivitySelectionRequest(sport = "Voleibol", level = "CAL-IT-$suffix")),
            isCoachChild = false,
            consentCancel = true,
            consentData = true,
        )

        // When / Then
        mockMvc.post("/api/v1/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(request)
            header(ParentVerificationTokenService.HEADER, tokenService.issue(request.parent.email))
        }.andExpect {
            status { isCreated() }
            jsonPath("$.calendarLinks") { isArray() }
            jsonPath("$.calendarLinks.length()") { value(1) }
            jsonPath("$.calendarLinks[0].sport") { value("Voleibol") }
            jsonPath("$.calendarLinks[0].level") { value("CAL-IT-$suffix") }
            jsonPath("$.calendarLinks[0].link") { value("https://calendar.google.com/voleibol123") }
        }
    }

    @Test
    fun `Should return empty whatsappLinks when activities have no links`() {
        // Given

        val suffix = System.nanoTime()
        activityRepository.saveAndFlush(
            Activity(
                sport = "Xadrez",
                level = "WA-NONE-$suffix",
                season = "2026/2027",
                schedule = emptyList(),
                price = BigDecimal("20.00"),
                location = "Sala Xadrez",
                program = "Regular",
                birthYears = listOf(2015, 2016),
                schoolYears = listOf("ANO_5"),
            ),
        )

        val request = CreateEnrollmentRequest(
            athlete = AthleteRequest(
                name = "NoWA Athlete $suffix",
                birthDate = LocalDate.of(2016, 7, 10),
                gender = "M",
                schoolYear = "ANO_5",
                isCaldinhasStudent = true,
            ),
            parent = ParentRequest(
                name = "NoWA Parent $suffix",
                email = "nowa-parent-$suffix@example.com",
                phone = "917890123",
                relation = "PAI",
                whatsAppConsent = false,
            ),
            selections = listOf(ActivitySelectionRequest(sport = "Xadrez", level = "WA-NONE-$suffix")),
            isCoachChild = false,
            consentCancel = true,
            consentData = true,
        )

        // When / Then
        mockMvc.post("/api/v1/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(request)
            header(ParentVerificationTokenService.HEADER, tokenService.issue(request.parent.email))
        }.andExpect {
            status { isCreated() }
            jsonPath("$.whatsappLinks") { isArray() }
            jsonPath("$.whatsappLinks.length()") { value(0) }
        }
    }

    @Test
    fun `a verified enrollment never rewrites an existing parent`() {
        val email = "existing-parent-${System.nanoTime()}@example.com"
        parentRepository.save(
            Parent(name = "Real Parent", email = email, phone = "910000000", nif = "123456789", relation = ParentRelation.MAE),
        )
        val request = CreateEnrollmentRequest(
            athlete = AthleteRequest(
                name = "Unrelated Child",
                birthDate = LocalDate.of(2016, 5, 20),
                gender = "M",
                schoolYear = "ANO_5",
                isCaldinhasStudent = false,
            ),
            parent = ParentRequest(
                name = "Impostor",
                email = email,
                phone = "999999999",
                nif = "999999990",
                relation = "PAI",
                whatsAppConsent = false,
            ),
            selections = listOf(ActivitySelectionRequest(sport = "Futsal", level = "PETIZES")),
            isCoachChild = false,
            consentCancel = true,
            consentData = true,
            consentImage = true,
        )

        mockMvc.post("/api/v1/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(request)
            header(ParentVerificationTokenService.HEADER, tokenService.issue(request.parent.email))
        }.andExpect { status { isCreated() } }

        val parent = parentRepository.findByEmail(email).orElseThrow()
        assertEquals("Real Parent", parent.name)
        assertEquals("910000000", parent.phone)
        assertEquals("123456789", parent.nif)
        assertEquals(ParentRelation.MAE, parent.relation)
    }

    @Test
    fun `each activity selection is validated`() {
        val request = CreateEnrollmentRequest(
            athlete = AthleteRequest(
                name = "Child",
                birthDate = LocalDate.of(2016, 5, 20),
                gender = "M",
                schoolYear = "ANO_5",
                isCaldinhasStudent = false,
            ),
            parent = ParentRequest(
                name = "Parent",
                email = "selection-${System.nanoTime()}@example.com",
                phone = "913456789",
                relation = "MAE",
                whatsAppConsent = false,
            ),
            selections = listOf(ActivitySelectionRequest(sport = " ", level = "PETIZES")),
            isCoachChild = false,
            consentCancel = true,
            consentData = true,
            consentImage = true,
        )

        mockMvc.post("/api/v1/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(request)
            header(ParentVerificationTokenService.HEADER, tokenService.issue(request.parent.email))
        }.andExpect {
            status { isBadRequest() }
            // The app's own handler answers, with the per-field messages the form shows.
            jsonPath("$.detail") { value(Messages.VALIDATION_INVALID_INPUT) }
            content { string(containsString("selections[0].sport")) }
            content { string(containsString(Messages.SPORT_REQUIRED)) }
        }
    }

    @Test
    fun `the upload grant covers only the new athlete, never the parent`() {
        val existingEmail = "grant-existing-${System.nanoTime()}@example.com"
        val existingParent = parentRepository.save(
            Parent(name = "Existing", email = existingEmail, relation = ParentRelation.MAE),
        )
        val request = CreateEnrollmentRequest(
            athlete = AthleteRequest(
                name = "Grant Child",
                birthDate = LocalDate.of(2016, 5, 20),
                gender = "M",
                schoolYear = "ANO_5",
                isCaldinhasStudent = false,
            ),
            parent = ParentRequest(
                name = "Someone",
                email = existingEmail,
                phone = "913456789",
                relation = "MAE",
                whatsAppConsent = false,
            ),
            selections = listOf(ActivitySelectionRequest(sport = "Futsal", level = "PETIZES")),
            isCoachChild = false,
            consentCancel = true,
            consentData = true,
            consentImage = true,
        )
        val response = objectMapper.readTree(
            mockMvc.post("/api/v1/enrollments") {
                contentType = MediaType.APPLICATION_JSON
                content = objectMapper.writeValueAsString(request)
                header(ParentVerificationTokenService.HEADER, tokenService.issue(request.parent.email))
            }.andExpect { status { isCreated() } }.andReturn().response.contentAsString,
        )
        val grant = response["uploadToken"].asString()
        val athleteId = response["athleteId"].asString()

        fun uploadUrl(entityType: String, entityId: String, grantHeader: String?) =
            mockMvc.post("/api/v1/documents/public-upload-url") {
                contentType = MediaType.APPLICATION_JSON
                if (grantHeader != null) header("X-Upload-Grant", grantHeader)
                content = objectMapper.writeValueAsString(
                    mapOf(
                        "entityType" to entityType,
                        "entityId" to entityId,
                        "docType" to "CITIZEN_CARD",
                        "fileName" to "cc.pdf",
                        "contentType" to "application/pdf",
                        "fileSize" to 2048,
                    ),
                )
            }

        uploadUrl("ATHLETE", athleteId, grant).andExpect { status { isOk() } }
        uploadUrl("PARENT", existingParent.id.toString(), grant).andExpect { status { isForbidden() } }
        uploadUrl("ATHLETE", athleteId, null).andExpect { status { isForbidden() } }
    }

    private fun newChildRequest(email: String) = CreateEnrollmentRequest(
        athlete = AthleteRequest(
            name = "Verified Child",
            birthDate = LocalDate.of(2016, 5, 20),
            gender = "M",
            schoolYear = "ANO_5",
            isCaldinhasStudent = false,
        ),
        parent = ParentRequest(
            name = "Parent",
            email = email,
            phone = "913456789",
            relation = "MAE",
            whatsAppConsent = false,
        ),
        selections = listOf(ActivitySelectionRequest(sport = "Futsal", level = "PETIZES")),
        isCoachChild = false,
        consentCancel = true,
        consentData = true,
        consentImage = true,
    )

    @Test
    fun `an enrollment without email verification is refused and touches no parent`() {
        val email = "archived-${System.nanoTime()}@example.com"
        val archived = parentRepository.save(
            Parent(name = "Archived", email = email, relation = ParentRelation.MAE)
                .apply { deletedAt = java.time.Instant.now() },
        )

        mockMvc.post("/api/v1/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(newChildRequest(email))
        }.andExpect {
            status { isForbidden() }
            jsonPath("$.detail") { value(Messages.PARENT_VERIFICATION_REQUIRED) }
        }

        // Still archived, and no athlete was attached to it.
        assertEquals(true, parentRepository.findByEmailIncludingDeleted(email).orElseThrow().deletedAt != null)
        assertEquals(0, submissionRepository.findAll().count { it.parent.id == archived.id })
    }

    @Test
    fun `the form's parent email must be the verified one`() {
        val victim = "victim-${System.nanoTime()}@example.com"

        mockMvc.post("/api/v1/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            header(ParentVerificationTokenService.HEADER, tokenService.issue("attacker@example.com"))
            content = objectMapper.writeValueAsString(newChildRequest(victim))
        }.andExpect {
            status { isBadRequest() }
            jsonPath("$.detail") { value(Messages.PARENT_EMAIL_NOT_VERIFIED) }
        }
        assertEquals(false, parentRepository.findByEmailIncludingDeleted(victim).isPresent)
    }

    @Test
    fun `a verified enrollment restores an archived parent`() {
        val email = "returning-${System.nanoTime()}@example.com"
        parentRepository.save(
            Parent(name = "Returning", email = email, relation = ParentRelation.MAE)
                .apply { deletedAt = java.time.Instant.now() },
        )

        mockMvc.post("/api/v1/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            header(ParentVerificationTokenService.HEADER, tokenService.issue(email))
            content = objectMapper.writeValueAsString(newChildRequest(email.uppercase()))
        }.andExpect { status { isCreated() } }

        val parent = parentRepository.findByEmail(email).orElseThrow()
        assertEquals(null, parent.deletedAt)
        assertEquals("Returning", parent.name)
    }

    private fun submit(request: CreateEnrollmentRequest, key: String?) = mockMvc.post("/api/v1/enrollments") {
        contentType = MediaType.APPLICATION_JSON
        content = objectMapper.writeValueAsString(request)
        header(ParentVerificationTokenService.HEADER, tokenService.issue(request.parent.email))
        if (key != null) header("Idempotency-Key", key)
    }

    @Test
    fun `the same form sent twice with its key gets the first result, not a second athlete`() {
        val request = newChildRequest("twice-${System.nanoTime()}@example.com")
        val key = java.util.UUID.randomUUID().toString()

        val first = submit(request, key).andExpect { status { isCreated() } }.andReturn().response.contentAsString
        val second = submit(request, key).andExpect { status { isCreated() } }.andReturn().response.contentAsString

        val firstId = objectMapper.readTree(first).get("submissionId").asString()
        org.junit.jupiter.api.Assertions.assertEquals(firstId, objectMapper.readTree(second).get("submissionId").asString())
        val parent = parentRepository.findByEmail(request.parent.email).get()
        org.junit.jupiter.api.Assertions.assertEquals(1, athleteRepository.findByParentIdAndDeletedAtIsNull(parent.id!!).size)
    }

    @Test
    fun `a second sign-up of a child already enrolled this season is refused`() {
        val request = newChildRequest("again-${System.nanoTime()}@example.com")
        submit(request, null).andExpect { status { isCreated() } }

        submit(request.copy(athlete = request.athlete.copy(name = "  verified   CHILD ")), null)
            .andExpect { status { isConflict() } }
    }

    @Test
    fun `validation and malformed bodies answer in Portuguese`() {
        val request = newChildRequest("pt-${System.nanoTime()}@example.com").copy(observations = "x".repeat(2001))
        submit(request, null).andExpect {
            status { isBadRequest() }
            jsonPath("$.errors.observations") { value(org.hamcrest.Matchers.containsString("caracteres")) }
        }
        mockMvc.post("/api/v1/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = "{not json"
        }.andExpect {
            status { isBadRequest() }
            jsonPath("$.detail") { value(org.hamcrest.Matchers.startsWith("Não foi possível ler os dados")) }
        }
    }
}
