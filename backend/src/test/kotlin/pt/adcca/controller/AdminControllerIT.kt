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
import pt.adcca.model.Coach
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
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
    private lateinit var parentRepository: ParentRepository

    @Autowired
    private lateinit var athleteRepository: AthleteRepository

    @Autowired
    private lateinit var coachRepository: CoachRepository

    @Autowired
    private lateinit var enrollmentSubmissionRepository: EnrollmentSubmissionRepository

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @BeforeEach
    fun setupSeason() {
        seasonRepository.findAll().filter { it.isActive }.forEach { it.isActive = false; seasonRepository.saveAndFlush(it) }
        val season = seasonRepository.findByName("2026/2027").orElseGet { seasonRepository.saveAndFlush(Season(name = "2026/2027")) }
        season.isActive = true
        seasonRepository.saveAndFlush(season)
        if (activityRepository.findBySeasonAndSportAndLevel("2026/2027", "Futsal", "PETIZES").isEmpty()) {
            activityRepository.save(
                Activity(
                    sport = "Futsal",
                    level = "PETIZES",
                    season = "2026/2027",
                    price = BigDecimal("30.00"),
                    location = "Pavilhão",
                    program = "Regular",
                ),
            )
        }
        if (activityRepository.findBySeasonAndSportAndLevel("2026/2027", "Xadrez", "INICIACAO").isEmpty()) {
            activityRepository.save(
                Activity(
                    sport = "Xadrez",
                    level = "INICIACAO",
                    season = "2026/2027",
                    price = BigDecimal("20.00"),
                    location = "Sala Xadrez",
                    program = "Regular",
                ),
            )
        }
        if (activityRepository.findBySeasonAndSportAndLevel("2026/2027", "Voleibol", "MINIS").isEmpty()) {
            activityRepository.save(
                Activity(
                    sport = "Voleibol",
                    level = "MINIS",
                    season = "2026/2027",
                    price = BigDecimal("28.00"),
                    location = "Pavilhão",
                    program = "Regular",
                ),
            )
        }
    }

    @Test
    fun `Should return activities list for admin`() {
        // Given
        val activity = activityRepository.save(Activity(
            sport = "Voleibol",
            level = "IT Admin Minis",
            season = "2026/2027",
            price = BigDecimal("27.00"),
            location = "Pavilhão",
        ))

        // When / Then
        mockMvc.get("/api/v1/admin/activities")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.id == '${activity.id}')]") { exists() }
                jsonPath("$[?(@.id == '${activity.id}')].sport") { value("Voleibol") }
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
        val activity = activityRepository.save(Activity(
            sport = "Xadrez",
            level = "IT Admin Xadrez",
            season = "2026/2027",
            price = BigDecimal("25.00"),
            location = "Sala Xadrez",
        ))

        // When / Then
        mockMvc.get("/api/v1/admin/activities/${activity.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.sport") { value("Xadrez") }
                jsonPath("$.id") { value(activity.id.toString()) }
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

    @Test
    fun `Should persist birthday email setting and expose birthday template`() {
        mockMvc.get("/api/v1/admin/settings")
            .andExpect {
                status { isOk() }
                jsonPath("$.birthdayEmailEnabled") { value(false) }
            }

        val requestBody = mapOf(
            "siblingDiscount" to BigDecimal("10.00"),
            "multiActivityDiscount" to BigDecimal("10.00"),
            "coachChildDiscount" to BigDecimal("10.00"),
            "siblingMultiActivityCumulative" to false,
            "siblingCoachChildCumulative" to false,
            "multiActivityCoachChildCumulative" to false,
            "paymentDayOfMonth" to 8,
            "birthdayEmailEnabled" to true,
        )

        mockMvc.put("/api/v1/admin/settings") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(requestBody)
        }.andExpect {
            status { isOk() }
            jsonPath("$.birthdayEmailEnabled") { value(true) }
        }

        mockMvc.get("/api/v1/admin/email-templates")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.templateKey == 'BIRTHDAY_CONGRATULATIONS')]") { isNotEmpty() }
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
                mapOf("sport" to "Futsal", "level" to "PETIZES"),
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
            jsonPath("$.selections[0].level") { value("PETIZES") }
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
                mapOf("sport" to "Futsal", "level" to "PETIZES"),
                mapOf("sport" to "Xadrez", "level" to "INICIACAO"),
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
                mapOf("sport" to "INVALID_SPORT", "level" to "TEST"),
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
                mapOf("sport" to "Voleibol", "level" to "MINIS"),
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
                mapOf("sport" to "Futsal", "level" to "PETIZES"),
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

    // --- Admin Athletes Integration Tests ---

    @Test
    fun `Should return athletes list`() {
        // Given
        val parent = parentRepository.save(Parent(
            name = "IT Athletes Parent",
            email = "it-athletes-${System.nanoTime()}@example.com",
            phone = "920000001",
            relation = ParentRelation.MAE,
            whatsAppConsent = true,
        ))
        athleteRepository.save(Athlete(
            name = "IT Athlete List",
            birthDate = LocalDate.of(2016, 3, 15),
            gender = Gender.M,
            schoolYear = "ANO_5",
            isCaldinhasStudent = true,
            parent = parent,
        ))

        // When / Then
        mockMvc.get("/api/v1/admin/athletes")
            .andExpect {
                status { isOk() }
                jsonPath("$") { isArray() }
                jsonPath("$[?(@.name == 'IT Athlete List')]") { exists() }
                jsonPath("$[?(@.name == 'IT Athlete List')].parentName") { value("IT Athletes Parent") }
            }
    }

    @Test
    fun `Should return athlete detail by ID`() {
        // Given
        val parent = parentRepository.save(Parent(
            name = "IT Detail Parent",
            email = "it-detail-${System.nanoTime()}@example.com",
            phone = "921000002",
            nif = "123456789",
            cc = "12345678ZZ90",
            ccValidity = LocalDate.of(2029, 8, 15),
            relation = ParentRelation.PAI,
            whatsAppConsent = false,
        ))
        val athlete = athleteRepository.save(Athlete(
            name = "IT Detail Athlete",
            birthDate = LocalDate.of(2014, 7, 20),
            gender = Gender.F,
            schoolYear = "ANO_7",
            nif = "987654321",
            cc = "12345678ZZ9",
            ccValidity = LocalDate.of(2030, 6, 30),
            address = "Rua IT, 42",
            zipCode = "4700-100",
            city = "Guimarães",
            height = 155,
            weight = 42,
            isCaldinhasStudent = false,
            parent = parent,
        ))

        // When / Then
        mockMvc.get("/api/v1/admin/athletes/${athlete.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.name") { value("IT Detail Athlete") }
                jsonPath("$.birthDate") { value("2014-07-20") }
                jsonPath("$.gender") { value("F") }
                jsonPath("$.schoolYear") { value("ANO_7") }
                jsonPath("$.nif") { value("987654321") }
                jsonPath("$.cc") { value("12345678ZZ9") }
                jsonPath("$.ccValidity") { value("2030-06-30") }
                jsonPath("$.address") { value("Rua IT, 42") }
                jsonPath("$.zipCode") { value("4700-100") }
                jsonPath("$.city") { value("Guimarães") }
                jsonPath("$.height") { value(155) }
                jsonPath("$.weight") { value(42) }
                jsonPath("$.parent.name") { value("IT Detail Parent") }
                jsonPath("$.parent.email") { exists() }
                jsonPath("$.parent.nif") { value("123456789") }
                jsonPath("$.parent.cc") { value("12345678ZZ90") }
                jsonPath("$.parent.ccValidity") { value("2029-08-15") }
                jsonPath("$.parent.relation") { value("PAI") }
                jsonPath("$.enrollmentHistory") { isArray() }
                jsonPath("$.documents") { isArray() }
                jsonPath("$.documents.length()") { value(0) }
            }
    }

    @Test
    fun `Should return athlete detail with enrollment history`() {
        // Given
        val parent = parentRepository.save(Parent(
            name = "IT History Parent",
            email = "it-history-${System.nanoTime()}@example.com",
            phone = "922000003",
            relation = ParentRelation.MAE,
            whatsAppConsent = true,
        ))
        val athlete = athleteRepository.save(Athlete(
            name = "IT History Athlete",
            birthDate = LocalDate.of(2015, 11, 8),
            gender = Gender.M,
            schoolYear = "ANO_6",
            isCaldinhasStudent = true,
            parent = parent,
        ))
        val submission = enrollmentSubmissionRepository.save(EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = "2026/2027",
            hasSibling = true,
            isCoachChild = false,
            consentCancel = true,
            consentData = true,
        ))
        // Need to add enrollment via the submission
        val infantisActivity = activityRepository.save(
            Activity(
                sport = "Futsal",
                level = "INFANTIS",
                season = "2026/2027",
                price = BigDecimal("30.00"),
                location = "Pavilhão",
                program = "Regular",
            ),
        )
        val enrollment = pt.adcca.model.Enrollment(
            submission = submission,
            athlete = athlete,
            activity = infantisActivity,
        )
        submission.enrollments.add(enrollment)
        enrollmentSubmissionRepository.save(submission)

        // When / Then
        mockMvc.get("/api/v1/admin/athletes/${athlete.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.enrollmentHistory.length()") { value(1) }
                jsonPath("$.enrollmentHistory[0].season") { value("2026/2027") }
                jsonPath("$.enrollmentHistory[0].hasSibling") { value(true) }
                jsonPath("$.enrollmentHistory[0].selections.length()") { value(1) }
                jsonPath("$.enrollmentHistory[0].selections[0].sport") { value("Futsal") }
                jsonPath("$.enrollmentHistory[0].selections[0].level") { value("INFANTIS") }
                jsonPath("$.enrollmentHistory[0].selections[0].status") { value("ACTIVE") }
                jsonPath("$.enrollmentHistory[0].selections[0].activityId") { exists() }
            }
    }

    @Test
    fun `Should return 404 for unknown athlete ID`() {
        // When / Then
        mockMvc.get("/api/v1/admin/athletes/00000000-0000-0000-0000-000000000000")
            .andExpect {
                status { isNotFound() }
            }
    }

    @Test
    fun `Should update athlete via admin endpoint`() {
        // Given
        val parent = parentRepository.save(Parent(
            name = "IT Update Ath Parent",
            email = "it-upd-ath-${System.nanoTime()}@example.com",
            phone = "923000004",
            relation = ParentRelation.PAI,
            whatsAppConsent = false,
        ))
        val athlete = athleteRepository.save(Athlete(
            name = "IT Before Update",
            birthDate = LocalDate.of(2017, 2, 28),
            gender = Gender.M,
            schoolYear = "ANO_3",
            isCaldinhasStudent = true,
            parent = parent,
        ))

        val updateBody = mapOf(
            "name" to "IT After Update",
            "birthDate" to "2017-02-28",
            "gender" to "M",
            "schoolYear" to "ANO_4",
            "nif" to "555666777",
            "address" to "Rua Atualizada, 5",
            "zipCode" to "4800-050",
            "city" to "Vizela",
            "height" to 125,
            "weight" to 28,
            "isCaldinhasStudent" to false,
            "parent" to mapOf(
                "name" to "IT Updated Ath Parent",
                "email" to parent.email,
                "phone" to "924000005",
                "relation" to "MAE",
                "whatsAppConsent" to true,
            ),
        )

        // When / Then
        mockMvc.put("/api/v1/admin/athletes/${athlete.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isOk() }
            jsonPath("$.name") { value("IT After Update") }
            jsonPath("$.schoolYear") { value("ANO_4") }
            jsonPath("$.nif") { value("555666777") }
            jsonPath("$.address") { value("Rua Atualizada, 5") }
            jsonPath("$.zipCode") { value("4800-050") }
            jsonPath("$.city") { value("Vizela") }
            jsonPath("$.height") { value(125) }
            jsonPath("$.weight") { value(28) }
            jsonPath("$.parent.name") { value("IT Updated Ath Parent") }
            jsonPath("$.parent.phone") { value("924000005") }
            jsonPath("$.parent.relation") { value("MAE") }
            jsonPath("$.parent.whatsAppConsent") { value(true) }
        }
    }

    @Test
    fun `Should return athlete detail with siblings`() {
        // Given
        val parent = parentRepository.save(Parent(
            name = "IT Siblings Parent",
            email = "it-siblings-${System.nanoTime()}@example.com",
            phone = "930000001",
            relation = ParentRelation.MAE,
            whatsAppConsent = true,
        ))
        val athlete1 = athleteRepository.save(Athlete(
            name = "IT Sibling A",
            birthDate = LocalDate.of(2016, 3, 15),
            gender = Gender.M,
            schoolYear = "ANO_5",
            isCaldinhasStudent = true,
            parent = parent,
        ))
        val athlete2 = athleteRepository.save(Athlete(
            name = "IT Sibling B",
            birthDate = LocalDate.of(2018, 8, 22),
            gender = Gender.F,
            schoolYear = "ANO_3",
            isCaldinhasStudent = true,
            parent = parent,
        ))

        // When / Then — athlete1 should see athlete2 as sibling
        mockMvc.get("/api/v1/admin/athletes/${athlete1.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.siblings.length()") { value(1) }
                jsonPath("$.siblings[0].name") { value("IT Sibling B") }
                jsonPath("$.siblings[0].gender") { value("F") }
                jsonPath("$.siblings[0].schoolYear") { value("ANO_3") }
            }

        // And athlete2 should see athlete1 as sibling
        mockMvc.get("/api/v1/admin/athletes/${athlete2.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.siblings.length()") { value(1) }
                jsonPath("$.siblings[0].name") { value("IT Sibling A") }
            }
    }

    @Test
    fun `Should return empty siblings for athlete without siblings`() {
        // Given
        val parent = parentRepository.save(Parent(
            name = "IT Only Child Parent",
            email = "it-only-child-${System.nanoTime()}@example.com",
            phone = "931000002",
            relation = ParentRelation.PAI,
            whatsAppConsent = false,
        ))
        val athlete = athleteRepository.save(Athlete(
            name = "IT Only Child",
            birthDate = LocalDate.of(2017, 5, 10),
            gender = Gender.M,
            schoolYear = "ANO_4",
            isCaldinhasStudent = false,
            parent = parent,
        ))

        // When / Then
        mockMvc.get("/api/v1/admin/athletes/${athlete.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.siblings.length()") { value(0) }
            }
    }

    @Test
    fun `Should return 404 when updating non-existent athlete`() {
        // Given
        val updateBody = mapOf(
            "name" to "Ghost",
            "birthDate" to "2016-01-01",
            "gender" to "M",
            "isCaldinhasStudent" to false,
            "parent" to mapOf(
                "name" to "Ghost Parent",
                "email" to "ghost@example.com",
                "phone" to "925000006",
                "relation" to "PAI",
                "whatsAppConsent" to false,
            ),
        )

        // When / Then
        mockMvc.put("/api/v1/admin/athletes/00000000-0000-0000-0000-000000000000") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isNotFound() }
        }
    }

    @Test
    fun `Should return 400 when updating athlete with invalid phone`() {
        // Given
        val parent = parentRepository.save(Parent(
            name = "IT Invalid Phone Parent",
            email = "it-inv-phone-${System.nanoTime()}@example.com",
            phone = "926000011",
            relation = ParentRelation.MAE,
            whatsAppConsent = false,
        ))
        val athlete = athleteRepository.save(Athlete(
            name = "IT Invalid Phone",
            birthDate = LocalDate.of(2018, 5, 10),
            gender = Gender.F,
            schoolYear = "ANO_2",
            isCaldinhasStudent = true,
            parent = parent,
        ))
        val updateBody = mapOf(
            "name" to "Updated",
            "birthDate" to "2018-05-10",
            "gender" to "F",
            "isCaldinhasStudent" to true,
            "phone" to "ABC123456",
            "parent" to mapOf(
                "name" to "Parent",
                "email" to parent.email,
                "relation" to "MAE",
                "whatsAppConsent" to false,
            ),
        )

        // When / Then
        mockMvc.put("/api/v1/admin/athletes/${athlete.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should return 400 when updating athlete with invalid parent phone`() {
        // Given
        val parent = parentRepository.save(Parent(
            name = "IT Invalid Parent Phone",
            email = "it-inv-pphone-${System.nanoTime()}@example.com",
            phone = "926000012",
            relation = ParentRelation.MAE,
            whatsAppConsent = false,
        ))
        val athlete = athleteRepository.save(Athlete(
            name = "IT Invalid Parent Phone",
            birthDate = LocalDate.of(2018, 5, 10),
            gender = Gender.F,
            schoolYear = "ANO_2",
            isCaldinhasStudent = true,
            parent = parent,
        ))
        val updateBody = mapOf(
            "name" to "Updated",
            "birthDate" to "2018-05-10",
            "gender" to "F",
            "isCaldinhasStudent" to true,
            "parent" to mapOf(
                "name" to "Parent",
                "email" to parent.email,
                "phone" to "ABC123456",
                "relation" to "MAE",
                "whatsAppConsent" to false,
            ),
        )

        // When / Then
        mockMvc.put("/api/v1/admin/athletes/${athlete.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should return 400 when updating athlete with invalid nif`() {
        // Given
        val parent = parentRepository.save(Parent(
            name = "IT Invalid NIF Parent",
            email = "it-inv-nif-${System.nanoTime()}@example.com",
            phone = "926000008",
            relation = ParentRelation.MAE,
            whatsAppConsent = false,
        ))
        val athlete = athleteRepository.save(Athlete(
            name = "IT Invalid NIF",
            birthDate = LocalDate.of(2018, 5, 10),
            gender = Gender.F,
            schoolYear = "ANO_2",
            isCaldinhasStudent = true,
            parent = parent,
        ))
        val updateBody = mapOf(
            "name" to "Updated",
            "birthDate" to "2018-05-10",
            "gender" to "F",
            "isCaldinhasStudent" to true,
            "nif" to "ABC123XYZ",
            "parent" to mapOf(
                "name" to "Parent",
                "email" to parent.email,
                "relation" to "MAE",
                "whatsAppConsent" to false,
            ),
        )

        // When / Then
        mockMvc.put("/api/v1/admin/athletes/${athlete.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should return 400 when updating athlete with invalid niss`() {
        // Given
        val parent = parentRepository.save(Parent(
            name = "IT Invalid NISS Parent",
            email = "it-inv-niss-${System.nanoTime()}@example.com",
            phone = "926000009",
            relation = ParentRelation.MAE,
            whatsAppConsent = false,
        ))
        val athlete = athleteRepository.save(Athlete(
            name = "IT Invalid NISS",
            birthDate = LocalDate.of(2018, 5, 10),
            gender = Gender.F,
            schoolYear = "ANO_2",
            isCaldinhasStudent = true,
            parent = parent,
        ))
        val updateBody = mapOf(
            "name" to "Updated",
            "birthDate" to "2018-05-10",
            "gender" to "F",
            "isCaldinhasStudent" to true,
            "niss" to "ABC12345678",
            "parent" to mapOf(
                "name" to "Parent",
                "email" to parent.email,
                "relation" to "MAE",
                "whatsAppConsent" to false,
            ),
        )

        // When / Then
        mockMvc.put("/api/v1/admin/athletes/${athlete.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should return 400 when updating athlete with invalid health number`() {
        // Given
        val parent = parentRepository.save(Parent(
            name = "IT Invalid Health Parent",
            email = "it-inv-health-${System.nanoTime()}@example.com",
            phone = "926000010",
            relation = ParentRelation.MAE,
            whatsAppConsent = false,
        ))
        val athlete = athleteRepository.save(Athlete(
            name = "IT Invalid Health",
            birthDate = LocalDate.of(2018, 5, 10),
            gender = Gender.F,
            schoolYear = "ANO_2",
            isCaldinhasStudent = true,
            parent = parent,
        ))
        val updateBody = mapOf(
            "name" to "Updated",
            "birthDate" to "2018-05-10",
            "gender" to "F",
            "isCaldinhasStudent" to true,
            "healthNumber" to "ABC123456",
            "parent" to mapOf(
                "name" to "Parent",
                "email" to parent.email,
                "relation" to "MAE",
                "whatsAppConsent" to false,
            ),
        )

        // When / Then
        mockMvc.put("/api/v1/admin/athletes/${athlete.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should return 400 when updating athlete with invalid zip code`() {
        // Given
        val parent = parentRepository.save(Parent(
            name = "IT Invalid Zip Parent",
            email = "it-inv-zip-${System.nanoTime()}@example.com",
            phone = "926000013",
            relation = ParentRelation.MAE,
            whatsAppConsent = false,
        ))
        val athlete = athleteRepository.save(Athlete(
            name = "IT Invalid Zip",
            birthDate = LocalDate.of(2018, 5, 10),
            gender = Gender.F,
            schoolYear = "ANO_2",
            isCaldinhasStudent = true,
            parent = parent,
        ))
        val updateBody = mapOf(
            "name" to "Updated",
            "birthDate" to "2018-05-10",
            "gender" to "F",
            "isCaldinhasStudent" to true,
            "zipCode" to "4700", // Invalid — missing suffix
            "parent" to mapOf(
                "name" to "Parent",
                "email" to parent.email,
                "relation" to "MAE",
                "whatsAppConsent" to false,
            ),
        )

        // When / Then
        mockMvc.put("/api/v1/admin/athletes/${athlete.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should accept valid zip code when updating athlete`() {
        // Given
        val parent = parentRepository.save(Parent(
            name = "IT Valid Zip Parent",
            email = "it-valid-zip-${System.nanoTime()}@example.com",
            phone = "926000014",
            relation = ParentRelation.MAE,
            whatsAppConsent = false,
        ))
        val athlete = athleteRepository.save(Athlete(
            name = "IT Valid Zip",
            birthDate = LocalDate.of(2018, 5, 10),
            gender = Gender.F,
            schoolYear = "ANO_2",
            isCaldinhasStudent = true,
            parent = parent,
        ))
        val updateBody = mapOf(
            "name" to "Updated",
            "birthDate" to "2018-05-10",
            "gender" to "F",
            "isCaldinhasStudent" to true,
            "zipCode" to "4700-001",
            "parent" to mapOf(
                "name" to "Parent",
                "email" to parent.email,
                "relation" to "MAE",
                "whatsAppConsent" to false,
            ),
        )

        // When / Then
        mockMvc.put("/api/v1/admin/athletes/${athlete.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isOk() }
            jsonPath("$.zipCode") { value("4700-001") }
        }
    }

    @Test
    fun `Should return 400 when creating enrollment with invalid zip code`() {
        // Given
        val requestBody = mapOf(
            "athlete" to mapOf(
                "name" to "IT Bad Zip",
                "birthDate" to "2016-06-01",
                "gender" to "M",
                "schoolYear" to "ANO_3",
                "isCaldinhasStudent" to false,
                "zipCode" to "47000-01", // Invalid format
            ),
            "parent" to mapOf(
                "name" to "IT Bad Zip Parent",
                "email" to "it-bad-zip-${System.nanoTime()}@example.com",
                "phone" to "914000099",
                "relation" to "PAI",
                "whatsAppConsent" to false,
            ),
            "selections" to listOf(
                mapOf("sport" to "Futsal", "level" to "PETIZES"),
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
    fun `Should return 400 when updating athlete with invalid gender`() {
        // Given
        val parent = parentRepository.save(Parent(
            name = "IT Invalid Gender Parent",
            email = "it-inv-gender-${System.nanoTime()}@example.com",
            phone = "926000007",
            relation = ParentRelation.MAE,
            whatsAppConsent = false,
        ))
        val athlete = athleteRepository.save(Athlete(
            name = "IT Invalid Gender",
            birthDate = LocalDate.of(2018, 5, 10),
            gender = Gender.F,
            schoolYear = "ANO_2",
            isCaldinhasStudent = true,
            parent = parent,
        ))

        val updateBody = mapOf(
            "name" to "Updated",
            "birthDate" to "2018-05-10",
            "gender" to "X", // Invalid
            "isCaldinhasStudent" to true,
            "parent" to mapOf(
                "name" to "Parent",
                "email" to parent.email,
                "phone" to "926000007",
                "relation" to "MAE",
                "whatsAppConsent" to false,
            ),
        )

        // When / Then
        mockMvc.put("/api/v1/admin/athletes/${athlete.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    // --- Admin Coaches Integration Tests ---

    @Test
    fun `Should list coaches`() {
        // Given
        coachRepository.save(Coach(name = "IT Coach List", sports = listOf("Futsal")))

        // When / Then
        mockMvc.get("/api/v1/admin/coaches")
            .andExpect {
                status { isOk() }
                jsonPath("$") { isArray() }
                jsonPath("$[?(@.name == 'IT Coach List')]") { exists() }
            }
    }

    @Test
    fun `Should create a coach`() {
        // Given
        val body = mapOf(
            "name" to "IT New Coach",
            "birthDate" to "1988-03-15",
            "sports" to listOf("Voleibol"),
            "phone" to "912111222",
            "email" to "it-coach-${System.nanoTime()}@adcca.pt",
        )

        // When / Then
        mockMvc.post("/api/v1/admin/coaches") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.id") { exists() }
            jsonPath("$.name") { value("IT New Coach") }
            jsonPath("$.birthDate") { value("1988-03-15") }
            jsonPath("$.sports[0]") { value("Voleibol") }
            jsonPath("$.phone") { value("912111222") }
        }
    }

    @Test
    fun `Should return 400 when creating coach without name`() {
        // When / Then
        mockMvc.post("/api/v1/admin/coaches") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("name" to ""))
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should return coach by ID`() {
        // Given
        val coach = coachRepository.save(Coach(
            name = "IT Coach Detail",
            sports = listOf("Xadrez"),
            phone = "913222333",
            email = "it-detail-coach@adcca.pt",
            nif = "111222333",
        ))

        // When / Then
        mockMvc.get("/api/v1/admin/coaches/${coach.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.id") { value(coach.id.toString()) }
                jsonPath("$.name") { value("IT Coach Detail") }
                jsonPath("$.sports[0]") { value("Xadrez") }
                jsonPath("$.phone") { value("913222333") }
                jsonPath("$.nif") { value("111222333") }
            }
    }

    @Test
    fun `Should return 404 for unknown coach ID`() {
        // When / Then
        mockMvc.get("/api/v1/admin/coaches/00000000-0000-0000-0000-000000000000")
            .andExpect {
                status { isNotFound() }
            }
    }

    @Test
    fun `Should update a coach`() {
        // Given
        val coach = coachRepository.save(Coach(
            name = "IT Coach Before",
            sports = listOf("Futsal"),
        ))
        val body = mapOf(
            "name" to "IT Coach After",
            "sports" to listOf("Futsal", "Voleibol"),
            "phone" to "914333444",
            "email" to "updated@adcca.pt",
        )

        // When / Then
        mockMvc.put("/api/v1/admin/coaches/${coach.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isOk() }
            jsonPath("$.name") { value("IT Coach After") }
            jsonPath("$.sports.length()") { value(2) }
            jsonPath("$.phone") { value("914333444") }
            jsonPath("$.email") { value("updated@adcca.pt") }
        }
    }

    @Test
    fun `Should return 404 when updating non-existent coach`() {
        // When / Then
        mockMvc.put("/api/v1/admin/coaches/00000000-0000-0000-0000-000000000000") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("name" to "Ghost"))
        }.andExpect {
            status { isNotFound() }
        }
    }

    @Test
    fun `Should delete a coach`() {
        // Given
        val coach = coachRepository.save(Coach(name = "IT Coach Delete", sports = emptyList()))

        // When / Then
        mockMvc.delete("/api/v1/admin/coaches/${coach.id}")
            .andExpect {
                status { isNoContent() }
            }

        mockMvc.get("/api/v1/admin/coaches/${coach.id}")
            .andExpect {
                status { isNotFound() }
            }
    }

    @Test
    fun `Should return 404 when deleting non-existent coach`() {
        // When / Then
        mockMvc.delete("/api/v1/admin/coaches/00000000-0000-0000-0000-000000000000")
            .andExpect {
                status { isNotFound() }
            }
    }

    // --- Admin Invite Integration Tests ---

    @Test
    fun `Should invite a new admin by email and return 204`() {
        // When / Then
        mockMvc.post("/api/v1/admin/settings/admins") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("email" to "new-admin@example.com"))
        }.andExpect {
            status { isNoContent() }
        }
    }

    @Test
    fun `Should invite existing user as admin and return 204`() {
        // When / Then — same email twice; second call promotes existing user
        mockMvc.post("/api/v1/admin/settings/admins") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("email" to "existing-admin@example.com"))
        }.andExpect {
            status { isNoContent() }
        }
    }

    @Test
    fun `Should return 400 when inviting admin with invalid email`() {
        // When / Then
        mockMvc.post("/api/v1/admin/settings/admins") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("email" to "not-an-email"))
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should return 400 when inviting admin with blank email`() {
        // When / Then
        mockMvc.post("/api/v1/admin/settings/admins") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("email" to ""))
        }.andExpect {
            status { isBadRequest() }
        }
    }

    // --- Settings ---

    @Test
    fun `Should return settings`() {
        mockMvc.get("/api/v1/admin/settings")
            .andExpect {
                status { isOk() }
                jsonPath("$.siblingDiscount") { exists() }
                jsonPath("$.multiActivityDiscount") { exists() }
                jsonPath("$.paymentDayOfMonth") { exists() }
            }
    }

    @Test
    fun `Should update settings`() {
        mockMvc.put("/api/v1/admin/settings") {
            contentType = MediaType.APPLICATION_JSON
            content = """
                {
                    "siblingDiscount": 15.00,
                    "multiActivityDiscount": 20.00,
                    "coachChildDiscount": 10.00,
                    "siblingMultiActivityCumulative": true,
                    "siblingCoachChildCumulative": false,
                    "multiActivityCoachChildCumulative": false,
                    "paymentDayOfMonth": 10,
                    "birthdayEmailEnabled": true
                }
            """.trimIndent()
        }.andExpect {
            status { isOk() }
            jsonPath("$.siblingDiscount") { value(15.0) }
            jsonPath("$.multiActivityDiscount") { value(20.0) }
            jsonPath("$.paymentDayOfMonth") { value(10) }
        }
    }

    // --- Seasons ---

    @Test
    fun `Should list seasons`() {
        mockMvc.get("/api/v1/admin/seasons")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(org.hamcrest.Matchers.greaterThan(0)) }
            }
    }

    @Test
    fun `Should create a new season`() {
        mockMvc.post("/api/v1/admin/seasons") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"name": "2028/2029"}"""
        }.andExpect {
            status { isCreated() }
            jsonPath("$.name") { value("2028/2029") }
        }
    }

    // --- Sports ---

    @Test
    fun `Should list sports`() {
        mockMvc.get("/api/v1/admin/sports")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(org.hamcrest.Matchers.greaterThan(0)) }
            }
    }

    @Test
    fun `Should create and delete a sport`() {
        mockMvc.post("/api/v1/admin/sports") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"name": "Rugby"}"""
        }.andExpect {
            status { isCreated() }
            jsonPath("$.sport") { value("Rugby") }
        }

        mockMvc.delete("/api/v1/admin/sports/Rugby")
            .andExpect { status { isNoContent() } }
    }

    @Test
    fun `Should return 400 when creating duplicate sport`() {
        mockMvc.post("/api/v1/admin/sports") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"name": "Futsal"}"""
        }.andExpect {
            status { isBadRequest() }
        }
    }

    // --- Locations ---

    @Test
    fun `Should list locations`() {
        mockMvc.get("/api/v1/admin/locations")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(org.hamcrest.Matchers.greaterThan(0)) }
            }
    }

    @Test
    fun `Should create and delete a location`() {
        mockMvc.post("/api/v1/admin/locations") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"name": "Campo Exterior"}"""
        }.andExpect {
            status { isCreated() }
            jsonPath("$.location") { value("Campo Exterior") }
        }

        mockMvc.delete("/api/v1/admin/locations/Campo Exterior")
            .andExpect { status { isNoContent() } }
    }

    // --- Programs ---

    @Test
    fun `Should list programs`() {
        mockMvc.get("/api/v1/admin/programs")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(org.hamcrest.Matchers.greaterThan(0)) }
            }
    }

    @Test
    fun `Should create and delete a program`() {
        mockMvc.post("/api/v1/admin/programs") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"name": "Intensivo"}"""
        }.andExpect {
            status { isCreated() }
            jsonPath("$.program") { value("Intensivo") }
        }

        mockMvc.delete("/api/v1/admin/programs/Intensivo")
            .andExpect { status { isNoContent() } }
    }

    // --- Parents ---

    @Test
    fun `Should list parents`() {
        // Ensure at least one parent exists
        if (parentRepository.findAll().isEmpty()) {
            parentRepository.save(
                Parent(
                    name = "Test Parent",
                    email = "parent-it@test.com",
                    relation = ParentRelation.MAE,
                ),
            )
        }

        mockMvc.get("/api/v1/admin/parents")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(org.hamcrest.Matchers.greaterThan(0)) }
            }
    }

    @Test
    fun `Should create a parent`() {
        mockMvc.post("/api/v1/admin/parents") {
            contentType = MediaType.APPLICATION_JSON
            content = """
                {
                    "name": "Maria Santos",
                    "email": "maria.santos.it@test.com",
                    "phone": "912345678",
                    "relation": "MAE",
                    "whatsAppConsent": true
                }
            """.trimIndent()
        }.andExpect {
            status { isCreated() }
            jsonPath("$.name") { value("Maria Santos") }
            jsonPath("$.email") { value("maria.santos.it@test.com") }
            jsonPath("$.relation") { value("MAE") }
        }
    }

    @Test
    fun `Should get parent by ID`() {
        val parent = parentRepository.save(
            Parent(
                name = "Get Parent Test",
                email = "get-parent-it@test.com",
                relation = ParentRelation.PAI,
            ),
        )

        mockMvc.get("/api/v1/admin/parents/${parent.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.name") { value("Get Parent Test") }
                jsonPath("$.documents") { isArray() }
            }
    }

    @Test
    fun `Should update a parent`() {
        val parent = parentRepository.save(
            Parent(
                name = "Update Parent Test",
                email = "update-parent-it@test.com",
                relation = ParentRelation.MAE,
            ),
        )

        mockMvc.put("/api/v1/admin/parents/${parent.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = """
                {
                    "name": "Updated Parent Name",
                    "email": "updated-parent-it@test.com",
                    "phone": "919999999",
                    "relation": "TUTOR",
                    "whatsAppConsent": false
                }
            """.trimIndent()
        }.andExpect {
            status { isOk() }
            jsonPath("$.name") { value("Updated Parent Name") }
            jsonPath("$.relation") { value("TUTOR") }
        }
    }
}
