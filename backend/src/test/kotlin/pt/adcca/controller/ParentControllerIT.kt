package pt.adcca.controller

import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import java.time.LocalDate
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Athlete
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository

class ParentControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var parentRepository: ParentRepository

    @Autowired
    private lateinit var athleteRepository: AthleteRepository

    @Autowired
    private lateinit var enrollmentSubmissionRepository: EnrollmentSubmissionRepository

    @Autowired
    private lateinit var seasonRepository: SeasonRepository

    @Autowired
    private lateinit var feriasEditionRepository: pt.adcca.repository.FeriasDesportivasEditionRepository

    @Autowired
    private lateinit var feriasEnrollmentRepository: pt.adcca.repository.FeriasDesportivasEnrollmentRepository

    @Test
    fun `an EE known only from the summer camps is listed apart from the club's, and still found`() {
        if (seasonRepository.findAll().none { it.isActive }) seasonRepository.save(Season(name = "2026/2027", isActive = true))
        val stamp = System.nanoTime()
        val campOnly = parentRepository.save(
            Parent(name = "Camp Only $stamp", email = "camp-$stamp@test.com", relation = ParentRelation.OUTRO),
        )
        val edition = feriasEditionRepository.save(
            pt.adcca.model.FeriasDesportivasEdition(
                name = "Natal $stamp",
                type = pt.adcca.model.FeriasDesportivasType.CHRISTMAS,
                startDate = LocalDate.of(2026, 12, 21),
                endDate = LocalDate.of(2026, 12, 23),
                season = "T${stamp % 1_000_000_000}",
            ),
        )
        feriasEnrollmentRepository.save(
            pt.adcca.model.FeriasDesportivasEnrollment(
                edition = edition,
                parent = campOnly,
                childName = "Kid",
                childBirthDate = LocalDate.of(2016, 1, 1),
                totalAmount = java.math.BigDecimal.TEN,
                billingMonth = "2026-12",
            ),
        )
        val clubParent = parentRepository.save(
            Parent(name = "Club $stamp", email = "club-$stamp@test.com", relation = ParentRelation.MAE),
        )
        athleteRepository.save(
            Athlete(name = "Club Kid", birthDate = LocalDate.of(2016, 3, 15), gender = Gender.M, parent = clubParent),
        )

        mockMvc.get("/api/v1/admin/parents").andExpect {
            jsonPath("$[?(@.id == '${campOnly.id}')]") { doesNotExist() }
            jsonPath("$[?(@.id == '${clubParent.id}')].campOnly") { value(false) }
        }
        mockMvc.get("/api/v1/admin/parents?campOnly=true").andExpect {
            jsonPath("$[?(@.id == '${campOnly.id}')].campOnly") { value(true) }
            jsonPath("$[?(@.id == '${clubParent.id}')]") { doesNotExist() }
        }
        mockMvc.get("/api/v1/admin/parents/search?query=Camp Only $stamp").andExpect {
            jsonPath("$[0].campOnly") { value(true) }
        }
    }

    @Test
    fun `Should list parents`() {
        val season = seasonRepository.save(Season(name = "2026/2027", isActive = true))
        val parent = parentRepository.save(
            Parent(
                name = "Test Parent",
                email = "parent-it@test.com",
                relation = ParentRelation.MAE,
            ),
        )
        // The admin parents list is scoped to the active season: only parents with an
        // enrollment submission in that season appear.
        val athlete = athleteRepository.save(
            Athlete(
                name = "Test Athlete",
                birthDate = LocalDate.of(2016, 3, 15),
                gender = Gender.M,
                isCaldinhasStudent = false,
                parent = parent,
            ),
        )
        enrollmentSubmissionRepository.save(
            EnrollmentSubmission(
                athlete = athlete,
                parent = parent,
                season = season.name,
                consentCancel = true,
                consentData = true,
            ),
        )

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
    fun `the parent page lists archived athletes apart`() {
        val parent = parentRepository.save(
            Parent(name = "Família", email = "familia-it@test.com", relation = ParentRelation.PAI),
        )
        athleteRepository.save(
            Athlete(
                name = "Ativo", birthDate = LocalDate.of(2015, 1, 1),
                gender = Gender.M, parent = parent,
            ),
        )
        athleteRepository.save(
            Athlete(
                name = "Arquivado", birthDate = LocalDate.of(2013, 1, 1),
                gender = Gender.F, parent = parent,
            ).apply { deletedAt = java.time.Instant.now() },
        )

        mockMvc.get("/api/v1/admin/parents/${parent.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.athletes.length()") { value(1) }
                jsonPath("$.athletes[0].name") { value("Ativo") }
                jsonPath("$.archivedAthletes.length()") { value(1) }
                jsonPath("$.archivedAthletes[0].name") { value("Arquivado") }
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
