package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import org.junit.jupiter.api.BeforeEach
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
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.FeeSuspensionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamAthleteRepository
import pt.adcca.repository.TeamRepository
import java.math.BigDecimal
import java.time.LocalDate
import pt.adcca.repository.InvoiceRepository

class SuspensionResolutionIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Autowired
    private lateinit var activityRepository: ActivityRepository

    @Autowired
    private lateinit var parentRepository: ParentRepository

    @Autowired
    private lateinit var athleteRepository: AthleteRepository

    @Autowired
    private lateinit var seasonRepository: SeasonRepository

    @Autowired
    private lateinit var enrollmentRepository: EnrollmentRepository

    @Autowired
    private lateinit var enrollmentSubmissionRepository: EnrollmentSubmissionRepository

    @Autowired
    private lateinit var teamRepository: TeamRepository

    @Autowired
    private lateinit var teamAthleteRepository: TeamAthleteRepository

    @Autowired
    private lateinit var feeSuspensionRepository: FeeSuspensionRepository

    @Autowired
    private lateinit var invoiceRepository: InvoiceRepository

    private lateinit var season: Season
    private lateinit var activity: Activity
    private lateinit var parent: Parent
    private lateinit var athlete: Athlete
    private lateinit var enrollment: Enrollment

    @BeforeEach
    fun setup() {
        feeSuspensionRepository.deleteAll()
        teamAthleteRepository.deleteAll()
        teamRepository.deleteAll()
        // Clear invoices first (cascades line items) so deleting enrollments can't hit the
        // invoice_line_items FK from rows another IT left in the shared container.
        invoiceRepository.deleteAll()
        enrollmentRepository.deleteAll()
        enrollmentSubmissionRepository.deleteAll()

        season = seasonRepository.findByName("2026/2027").orElseGet {
            seasonRepository.save(Season(name = "2026/2027", isActive = true))
        }
        seasonRepository.findAll().filter { it.isActive && it.id != season.id }.forEach { it.isActive = false; seasonRepository.saveAndFlush(it) }
        if (!season.isActive) { season.isActive = true; seasonRepository.saveAndFlush(season) }

        activity = activityRepository.save(
            Activity(
                sport = "Futsal",
                level = "PETIZES",
                season = "2026/2027",
                price = BigDecimal("27.00"),
                location = "Pavilhão",
                program = "ADCCA",
            ),
        )

        parent = parentRepository.save(
            Parent(
                name = "Test Parent Susp Resolve",
                email = "susp-resolve-${System.nanoTime()}@test.com",
                phone = "912000001",
                relation = ParentRelation.PAI,
            ),
        )

        athlete = athleteRepository.save(
            Athlete(
                name = "Test Athlete Susp Resolve",
                birthDate = LocalDate.of(2016, 3, 15),
                gender = Gender.M,
                parent = parent,
            ),
        )

        val submission = enrollmentSubmissionRepository.save(
            EnrollmentSubmission(
                athlete = athlete,
                parent = parent,
                season = "2026/2027",
                consentCancel = true,
                consentData = true,
            ),
        )

        enrollment = enrollmentRepository.save(
            Enrollment(
                athlete = athlete,
                activity = activity,
                submission = submission,
                status = EnrollmentStatus.ACTIVE,
            ),
        )
    }

    // --- Activity Athletes endpoint ---

    @Test
    fun `GET activity athletes returns suspended=false when no suspension`() {
        mockMvc.get("/api/v1/admin/activities/${activity.id}/athletes")
            .andExpect {
                status { isOk() }
                jsonPath("$[0].suspended") { value(false) }
                jsonPath("$[0].athleteId") { value(athlete.id.toString()) }
                jsonPath("$[0].parentEmail") { value(parent.email) }
            }
    }

    @Test
    fun `GET activity athletes returns suspended=true when athlete directly suspended`() {
        // Suspend athlete
        createSuspension(athleteId = athlete.id.toString())

        mockMvc.get("/api/v1/admin/activities/${activity.id}/athletes")
            .andExpect {
                status { isOk() }
                jsonPath("$[0].suspended") { value(true) }
            }
    }

    @Test
    fun `GET activity athletes returns suspended=true when parent suspended (cascade)`() {
        // Suspend parent
        createSuspension(parentId = parent.id.toString())

        mockMvc.get("/api/v1/admin/activities/${activity.id}/athletes")
            .andExpect {
                status { isOk() }
                jsonPath("$[0].suspended") { value(true) }
            }
    }

    @Test
    fun `GET activity athletes returns suspended=true when enrollment suspended`() {
        // Suspend enrollment
        createSuspension(enrollmentId = enrollment.id.toString())

        mockMvc.get("/api/v1/admin/activities/${activity.id}/athletes")
            .andExpect {
                status { isOk() }
                jsonPath("$[0].suspended") { value(true) }
            }
    }

    // --- Teams endpoint ---

    @Test
    fun `GET teams returns suspended=false for athlete without suspension`() {
        val team = createTeamWithAthlete()

        mockMvc.get("/api/v1/admin/teams?sport=Futsal&season=2026/2027")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.id == '${team.id}')].athletes[0].suspended") { value(false) }
            }
    }

    @Test
    fun `GET teams returns suspended=true when athlete directly suspended`() {
        createTeamWithAthlete()
        createSuspension(athleteId = athlete.id.toString())

        mockMvc.get("/api/v1/admin/teams?sport=Futsal&season=2026/2027")
            .andExpect {
                status { isOk() }
                jsonPath("$[0].athletes[0].suspended") { value(true) }
            }
    }

    @Test
    fun `GET teams returns suspended=true when parent suspended (cascade)`() {
        createTeamWithAthlete()
        createSuspension(parentId = parent.id.toString())

        mockMvc.get("/api/v1/admin/teams?sport=Futsal&season=2026/2027")
            .andExpect {
                status { isOk() }
                jsonPath("$[0].athletes[0].suspended") { value(true) }
            }
    }

    @Test
    fun `GET team by id returns suspended=true for suspended athlete`() {
        val team = createTeamWithAthlete()
        createSuspension(athleteId = athlete.id.toString())

        mockMvc.get("/api/v1/admin/teams/${team.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.athletes[0].suspended") { value(true) }
            }
    }

    // --- Activities list endpoint (suspendedAthleteCount) ---

    @Test
    fun `GET activities returns suspendedAthleteCount=0 when no suspensions`() {
        mockMvc.get("/api/v1/admin/activities?season=2026/2027")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.id == '${activity.id}')].enrolledAthleteCount") { value(1) }
                jsonPath("$[?(@.id == '${activity.id}')].suspendedAthleteCount") { value(0) }
            }
    }

    @Test
    fun `GET activities returns suspendedAthleteCount=1 when athlete suspended`() {
        createSuspension(athleteId = athlete.id.toString())

        mockMvc.get("/api/v1/admin/activities?season=2026/2027")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.id == '${activity.id}')].suspendedAthleteCount") { value(1) }
            }
    }

    @Test
    fun `GET activities returns suspendedAthleteCount=1 when parent suspended (cascade)`() {
        createSuspension(parentId = parent.id.toString())

        mockMvc.get("/api/v1/admin/activities?season=2026/2027")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.id == '${activity.id}')].suspendedAthleteCount") { value(1) }
            }
    }

    @Test
    fun `GET activity by id returns correct suspendedAthleteCount`() {
        createSuspension(enrollmentId = enrollment.id.toString())

        mockMvc.get("/api/v1/admin/activities/${activity.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.enrolledAthleteCount") { value(1) }
                jsonPath("$.suspendedAthleteCount") { value(1) }
            }
    }

    // --- Helpers ---

    private fun createTeamWithAthlete(): Team {
        val team = teamRepository.save(Team(name = "Test Team Susp", activity = activity))
        teamAthleteRepository.save(
            TeamAthlete(
                id = TeamAthleteId(teamId = team.id!!, athleteId = athlete.id!!),
                team = team,
                athlete = athlete,
                jerseyNumber = 7,
            ),
        )
        return team
    }

    private fun createSuspension(
        parentId: String? = null,
        athleteId: String? = null,
        enrollmentId: String? = null,
    ) {
        val body = mutableMapOf(
            "startDate" to "2025-01-01",
            "reason" to "Test suspension",
        )
        parentId?.let { body["parentId"] = it }
        athleteId?.let { body["athleteId"] = it }
        enrollmentId?.let { body["enrollmentId"] = it }

        mockMvc.post("/api/v1/admin/suspensions") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect { status { isCreated() } }
    }
}
