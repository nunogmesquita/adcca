package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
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
import pt.adcca.error.Messages
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Coach
import pt.adcca.model.CoachKind
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachChildRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository

class AthleteControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var seasonRepository: SeasonRepository

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var activityRepository: ActivityRepository

    @Autowired
    private lateinit var parentRepository: ParentRepository

    @Autowired
    private lateinit var coachChildRule: pt.adcca.service.CoachChildRule

    @Autowired
    private lateinit var athleteRepository: AthleteRepository

    @Autowired
    private lateinit var enrollmentSubmissionRepository: EnrollmentSubmissionRepository

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Autowired
    private lateinit var coachRepository: CoachRepository

    @Autowired
    private lateinit var coachChildRepository: CoachChildRepository

    @BeforeEach
    fun setupSeason() {
        seasonRepository.saveAndFlush(Season(name = "2026/2027", isActive = true))
        activityRepository.save(
            Activity(
                sport = "Futsal",
                level = "PETIZES",
                season = "2026/2027",
                price = BigDecimal("30.00"),
                location = "Pavilhão",
                birthYears = (2005..2020).toList(),
                program = "Regular",
            ),
        )
        if (activityRepository.findBySeasonAndSportAndLevel("2026/2027", "Xadrez", "INICIACAO").isEmpty()) {
            activityRepository.save(
                Activity(
                    sport = "Xadrez",
                    level = "INICIACAO",
                    season = "2026/2027",
                    price = BigDecimal("20.00"),
                    location = "Sala Xadrez",
                    birthYears = (2005..2020).toList(),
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
                    birthYears = (2005..2020).toList(),
                    program = "Regular",
                ),
            )
        }
    }

    // --- Athletes ---

    @Test
    fun `Should return athletes list`() {
        val parent = parentRepository.save(Parent(
            name = "IT Athletes Parent",
            email = "it-athletes-${System.nanoTime()}@example.com",
            phone = "920000001",
            relation = ParentRelation.MAE,
            whatsAppConsent = true,
        ))
        val athlete = athleteRepository.save(Athlete(
            name = "IT Athlete List",
            birthDate = LocalDate.of(2016, 3, 15),
            gender = Gender.M,
            schoolYear = "ANO_5",
            isCaldinhasStudent = true,
            parent = parent,
        ))
        // The admin athletes list is scoped to the active season: only athletes with an
        // enrollment submission in that season appear.
        enrollmentSubmissionRepository.save(EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = "2026/2027",
            consentCancel = true,
            consentData = true,
        ))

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
        val parent = parentRepository.save(Parent(
            name = "IT Detail Parent",
            email = "it-detail-${System.nanoTime()}@example.com",
            phone = "921000002",
            nif = "123456789",
            cc = "12345678ZZ91",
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
            cc = "123456789ZZ1",
            ccValidity = LocalDate.of(2030, 6, 30),
            address = "Rua IT, 42",
            zipCode = "4700-100",
            city = "Guimarães",
            height = 155,
            weight = 42,
            isCaldinhasStudent = false,
            parent = parent,
        ))

        mockMvc.get("/api/v1/admin/athletes/${athlete.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.name") { value("IT Detail Athlete") }
                jsonPath("$.birthDate") { value("2014-07-20") }
                jsonPath("$.gender") { value("F") }
                jsonPath("$.schoolYear") { value("ANO_7") }
                jsonPath("$.nif") { value("987654321") }
                jsonPath("$.cc") { value("123456789ZZ1") }
                jsonPath("$.ccValidity") { value("2030-06-30") }
                jsonPath("$.address") { value("Rua IT, 42") }
                jsonPath("$.zipCode") { value("4700-100") }
                jsonPath("$.city") { value("Guimarães") }
                jsonPath("$.height") { value(155) }
                jsonPath("$.weight") { value(42) }
                jsonPath("$.parent.name") { value("IT Detail Parent") }
                jsonPath("$.parent.email") { exists() }
                jsonPath("$.parent.nif") { value("123456789") }
                jsonPath("$.parent.cc") { value("12345678ZZ91") }
                jsonPath("$.parent.ccValidity") { value("2029-08-15") }
                jsonPath("$.parent.relation") { value("PAI") }
                jsonPath("$.enrollmentHistory") { isArray() }
                jsonPath("$.documents") { isArray() }
                jsonPath("$.documents.length()") { value(0) }
            }
    }

    @Test
    fun `Should return athlete detail with enrollment history`() {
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
            consentCancel = true,
            consentData = true,
        ))
        val infantisActivity = activityRepository.save(
            Activity(
                sport = "Futsal",
                level = "INFANTIS",
                season = "2026/2027",
                price = BigDecimal("30.00"),
                location = "Pavilhão",
                birthYears = (2005..2020).toList(),
                program = "Regular",
            ),
        )
        val enrollment = Enrollment(
            submission = submission,
            athlete = athlete,
            activity = infantisActivity,
        )
        submission.enrollments.add(enrollment)
        enrollmentSubmissionRepository.save(submission)

        mockMvc.get("/api/v1/admin/athletes/${athlete.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.enrollmentHistory.length()") { value(1) }
                jsonPath("$.enrollmentHistory[0].season") { value("2026/2027") }
                jsonPath("$.enrollmentHistory[0].selections.length()") { value(1) }
                jsonPath("$.enrollmentHistory[0].selections[0].sport") { value("Futsal") }
                jsonPath("$.enrollmentHistory[0].selections[0].level") { value("INFANTIS") }
                jsonPath("$.enrollmentHistory[0].selections[0].status") { value("ACTIVE") }
                jsonPath("$.enrollmentHistory[0].selections[0].activityId") { exists() }
            }
    }

    @Test
    fun `Should return 404 for unknown athlete ID`() {
        mockMvc.get("/api/v1/admin/athletes/00000000-0000-0000-0000-000000000000")
            .andExpect {
                status { isNotFound() }
            }
    }

    @Test
    fun `an admin sets the image consent on the athlete's latest enrolment`() {
        val parent = parentRepository.save(Parent(
            name = "IT Consent Parent",
            email = "it-consent-${System.nanoTime()}@example.com",
            relation = ParentRelation.MAE,
        ))
        val athlete = athleteRepository.save(Athlete(
            name = "IT Consent",
            birthDate = LocalDate.of(2016, 3, 15),
            gender = Gender.F,
            parent = parent,
        ))
        fun edit(consent: Boolean) = mockMvc.put("/api/v1/admin/athletes/${athlete.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(
                mapOf("name" to "IT Consent", "birthDate" to "2016-03-15", "gender" to "F", "imageConsent" to consent),
            )
        }

        // Enrolled or not, the answer is the athlete's own.
        edit(true).andExpect {
            status { isOk() }
            jsonPath("$.imageConsent") { value(true) }
        }
        org.junit.jupiter.api.Assertions.assertEquals(
            true,
            athleteRepository.findById(athlete.id!!).get().imageConsent,
        )
        edit(false).andExpect { jsonPath("$.imageConsent") { value(false) } }
    }

    @Test
    fun `an athlete is created with the image consent the admin ticked`() {
        mockMvc.post("/api/v1/admin/athletes") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(
                mapOf(
                    "name" to "IT Created Consent",
                    "birthDate" to "2016-03-15",
                    "gender" to "F",
                    "imageConsent" to true,
                    "parent" to mapOf(
                        "name" to "IT Created Consent Parent",
                        "email" to "it-created-consent-${System.nanoTime()}@example.com",
                        "relation" to "MAE",
                    ),
                ),
            )
        }.andExpect {
            status { isCreated() }
            jsonPath("$.imageConsent") { value(true) }
        }
    }

    @Test
    fun `a new athlete's guardian whose email is on file is refused by name`() {
        val email = "it-known-guardian-${System.nanoTime()}@example.com"
        val body = mapOf(
            "name" to "IT Known Guardian",
            "birthDate" to "2016-03-15",
            "gender" to "F",
            "parent" to mapOf("name" to "IT Known Guardian Parent", "email" to email, "relation" to "MAE"),
        )
        fun create() = mockMvc.post("/api/v1/admin/athletes") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }

        create().andExpect { status { isCreated() } }
        create().andExpect {
            status { isBadRequest() }
            jsonPath("$.detail") { value(Messages.PARENT_EMAIL_EXISTS.format(email)) }
        }
    }

    @Test
    fun `Should update athlete via admin endpoint`() {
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
            "nif" to "555666778",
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

        mockMvc.put("/api/v1/admin/athletes/${athlete.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isOk() }
            jsonPath("$.name") { value("IT After Update") }
            jsonPath("$.schoolYear") { value("ANO_4") }
            jsonPath("$.nif") { value("555666778") }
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

        mockMvc.get("/api/v1/admin/athletes/${athlete1.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.siblings.length()") { value(1) }
                jsonPath("$.siblings[0].name") { value("IT Sibling B") }
                jsonPath("$.siblings[0].gender") { value("F") }
                jsonPath("$.siblings[0].schoolYear") { value("ANO_3") }
            }

        mockMvc.get("/api/v1/admin/athletes/${athlete2.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.siblings.length()") { value(1) }
                jsonPath("$.siblings[0].name") { value("IT Sibling A") }
            }
    }

    @Test
    fun `Should return empty siblings for athlete without siblings`() {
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

        mockMvc.get("/api/v1/admin/athletes/${athlete.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.siblings.length()") { value(0) }
            }
    }

    @Test
    fun `Should return 404 when updating non-existent athlete`() {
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

        mockMvc.put("/api/v1/admin/athletes/00000000-0000-0000-0000-000000000000") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isNotFound() }
        }
    }

    @Test
    fun `Should return 400 when updating athlete with invalid phone`() {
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

        mockMvc.put("/api/v1/admin/athletes/${athlete.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should return 400 when updating athlete with invalid parent phone`() {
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

        mockMvc.put("/api/v1/admin/athletes/${athlete.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should return 400 when updating athlete with invalid nif`() {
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

        mockMvc.put("/api/v1/admin/athletes/${athlete.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should return 400 when updating athlete with invalid zip code`() {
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
            "zipCode" to "4700",
            "parent" to mapOf(
                "name" to "Parent",
                "email" to parent.email,
                "relation" to "MAE",
                "whatsAppConsent" to false,
            ),
        )

        mockMvc.put("/api/v1/admin/athletes/${athlete.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should accept valid zip code when updating athlete`() {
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

        mockMvc.put("/api/v1/admin/athletes/${athlete.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isOk() }
            jsonPath("$.zipCode") { value("4700-001") }
        }
    }

    @Test
    fun `Should return 400 when updating athlete with invalid gender`() {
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
            "gender" to "X",
            "isCaldinhasStudent" to true,
            "parent" to mapOf(
                "name" to "Parent",
                "email" to parent.email,
                "phone" to "926000007",
                "relation" to "MAE",
                "whatsAppConsent" to false,
            ),
        )

        mockMvc.put("/api/v1/admin/athletes/${athlete.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    // --- Enrollments ---

    @Test
    fun `Should return enrollments list for admin`() {
        mockMvc.get("/api/v1/admin/enrollments")
            .andExpect {
                status { isOk() }
                jsonPath("$") { isArray() }
            }
    }

    @Test
    fun `Should create enrollment via admin endpoint`() {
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
            "isCoachChild" to false,
            "observations" to "Criado via IT",
        )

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
    fun `Should link the athlete to a coach and give the guardian the coach-child discount`() {
        val coach = coachRepository.saveAndFlush(Coach(name = "Rui Treinador", kind = CoachKind.COACH))
        val email = "it-coach-pai-${System.nanoTime()}@example.com"
        val requestBody = mapOf(
            "athlete" to mapOf(
                "name" to "IT Filho Treinador",
                "birthDate" to "2016-05-20",
                "gender" to "M",
                "schoolYear" to "ANO_5",
                "isCaldinhasStudent" to false,
            ),
            "parent" to mapOf(
                "name" to "IT Pai Treinador",
                "email" to email,
                "phone" to "912000003",
                "relation" to "PAI",
                "whatsAppConsent" to false,
            ),
            "selections" to listOf(mapOf("sport" to "Futsal", "level" to "PETIZES")),
            "isCoachChild" to false,
            "coachId" to coach.id.toString(),
        )

        val response = mockMvc.post("/api/v1/admin/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(requestBody)
        }.andExpect { status { isCreated() } }.andReturn().response.contentAsString

        val athleteId = java.util.UUID.fromString(objectMapper.readTree(response)["athlete"]["id"].asText())
        org.junit.jupiter.api.Assertions.assertTrue(
            coachChildRepository.existsByCoachIdAndAthleteId(coach.id!!, athleteId),
        )
        org.junit.jupiter.api.Assertions.assertTrue(
            coachChildRule.applies(parentRepository.findByEmail(email).get()),
        )
    }

    @Test
    fun `Should create enrollment with multiple selections`() {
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
            "isCoachChild" to false,
        )

        mockMvc.post("/api/v1/admin/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(requestBody)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.selections.length()") { value(2) }
        }
    }

    @Test
    fun `Should return 400 when creating enrollment with invalid sport`() {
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
            "isCoachChild" to false,
        )

        mockMvc.post("/api/v1/admin/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(requestBody)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should return 400 when creating enrollment with empty selections`() {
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
            "isCoachChild" to false,
        )

        mockMvc.post("/api/v1/admin/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(requestBody)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should update enrollment via admin endpoint`() {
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
            "isCoachChild" to true,
        )

        mockMvc.put("/api/v1/admin/enrollments/${submission.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isOk() }
            jsonPath("$.athlete.name") { value("IT Updated Atleta Name") }
            jsonPath("$.parentName") { value("IT Updated Parent Name") }
            jsonPath("$.selections.length()") { value(1) }
            jsonPath("$.selections[0].sport") { value("Voleibol") }
        }
    }

    @Test
    fun `Should keep the athlete's card validity when an enrollment is saved as it was read`() {
        val validity = LocalDate.of(2027, 1, 20)
        val renewalRequestedAt = Instant.parse("2026-12-01T10:00:00Z")
        val parent = parentRepository.save(Parent(
            name = "IT Validity Parent",
            email = "it-validity-${System.nanoTime()}@example.com",
            phone = "916000007",
            relation = ParentRelation.MAE,
        ))
        val athlete = athleteRepository.save(
            Athlete(
                name = "IT Validity Atleta",
                birthDate = LocalDate.of(2017, 4, 10),
                gender = Gender.F,
                parent = parent,
            ).apply {
                ccValidity = validity
                ccRenewalRequestedAt = renewalRequestedAt
            },
        )
        val submission = enrollmentSubmissionRepository.save(EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = "2026/2027",
            consentCancel = true,
            consentData = true,
        ))

        // As the edit page does: every section saved sends back the whole athlete the list returned.
        val enrollments = mockMvc.get("/api/v1/admin/enrollments").andReturn().response.contentAsString
        val athleteAsRead = objectMapper.readTree(enrollments)
            .first { it["id"].asText() == submission.id.toString() }["athlete"]
        val updateBody = mapOf(
            "athlete" to athleteAsRead,
            "parent" to mapOf(
                "name" to "IT Validity Parent Renamed",
                "email" to parent.email,
                "phone" to parent.phone,
                "relation" to "MAE",
                "whatsAppConsent" to false,
            ),
            "selections" to listOf(mapOf("sport" to "Futsal", "level" to "PETIZES")),
            "isCoachChild" to false,
        )

        mockMvc.put("/api/v1/admin/enrollments/${submission.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isOk() }
            jsonPath("$.parentName") { value("IT Validity Parent Renamed") }
        }

        val saved = athleteRepository.findById(athlete.id!!).orElseThrow()
        assertEquals(validity, saved.ccValidity)
        assertEquals(renewalRequestedAt, saved.ccRenewalRequestedAt)
    }

    @Test
    fun `Should return 404 when updating non-existent enrollment`() {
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
            "isCoachChild" to false,
        )

        mockMvc.put("/api/v1/admin/enrollments/00000000-0000-0000-0000-000000000000") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(updateBody)
        }.andExpect {
            status { isNotFound() }
        }
    }

    @Test
    fun `Should delete enrollment via admin endpoint`() {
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
            consentCancel = true,
            consentData = true,
        ))

        mockMvc.delete("/api/v1/admin/enrollments/${submission.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.deleted") { value(true) }
                jsonPath("$.message") { value("Inscrição eliminada com sucesso") }
            }

        mockMvc.get("/api/v1/admin/enrollments")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.id == '${submission.id}')]") { doesNotExist() }
            }
    }

    @Test
    fun `Should return 404 when deleting non-existent enrollment`() {
        mockMvc.delete("/api/v1/admin/enrollments/00000000-0000-0000-0000-000000000000")
            .andExpect {
                status { isNotFound() }
            }
    }

    @Test
    fun `Should return 400 when creating enrollment with invalid zip code`() {
        val requestBody = mapOf(
            "athlete" to mapOf(
                "name" to "IT Bad Zip",
                "birthDate" to "2016-06-01",
                "gender" to "M",
                "schoolYear" to "ANO_3",
                "isCaldinhasStudent" to false,
                "zipCode" to "47000-01",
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
            "isCoachChild" to false,
        )

        mockMvc.post("/api/v1/admin/enrollments") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(requestBody)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `admin athlete search matches by name and treats LIKE wildcards literally`() {
        val parent = parentRepository.save(
            Parent(name = "Search Parent", email = "search-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
        )
        athleteRepository.save(
            Athlete(name = "Rita Pesquisa", birthDate = LocalDate.of(2015, 1, 2), gender = Gender.F, parent = parent),
        )

        mockMvc.get("/api/v1/admin/athletes/search") { param("name", "pesquisa") }
            .andExpect {
                status { isOk() }
                jsonPath("$[0].name") { value("Rita Pesquisa") }
            }

        // "___" would match every name if the underscores were treated as LIKE wildcards.
        mockMvc.get("/api/v1/admin/athletes/search") { param("name", "___") }
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(0) }
            }
    }

    @Test
    fun `admin athlete search finds a guardian's athletes too, after those of that name`() {
        fun athlete(name: String, guardian: String) = athleteRepository.save(
            Athlete(
                name = name,
                birthDate = LocalDate.of(2015, 1, 2),
                gender = Gender.F,
                parent = parentRepository.save(
                    Parent(name = guardian, email = "search-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
                ),
            ),
        )
        athlete("Alice Procura", guardian = "Zulmira Procura")
        athlete("Zulmira Procura", guardian = "Bento Procura")

        mockMvc.get("/api/v1/admin/athletes/search") { param("name", "zulmira proc") }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(2) }
            jsonPath("$[0].name") { value("Zulmira Procura") }
            jsonPath("$[1].name") { value("Alice Procura") }
            jsonPath("$[1].parentName") { value("Zulmira Procura") }
        }
    }
}
