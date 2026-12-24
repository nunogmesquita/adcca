package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import java.math.BigDecimal
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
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
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.model.enums.PlayerPosition
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamAthleteRepository
import pt.adcca.repository.TeamRepository

class TeamControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Autowired
    private lateinit var teamRepository: TeamRepository

    @Autowired
    private lateinit var teamAthleteRepository: TeamAthleteRepository

    @Autowired
    private lateinit var activityRepository: ActivityRepository

    @Autowired
    private lateinit var coachRepository: CoachRepository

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
    private lateinit var invoiceRepository: InvoiceRepository

    private lateinit var season: Season
    private lateinit var activity: Activity
    private lateinit var coach: Coach

    companion object {
        private var testCounter = 0
    }

    @BeforeEach
    fun setup() {
        testCounter++
        teamAthleteRepository.deleteAll()
        teamRepository.deleteAll()
        enrollmentRepository.deleteAll()
        enrollmentSubmissionRepository.deleteAll()

        seasonRepository.findAll().filter { it.isActive }.forEach { it.isActive = false; seasonRepository.saveAndFlush(it) }
        season = seasonRepository.findByName("2026/2027").orElseGet { seasonRepository.saveAndFlush(Season(name = "2026/2027")) }
        season.isActive = true
        seasonRepository.saveAndFlush(season)

        activity = activityRepository.save(
            Activity(
                sport = "Futsal",
                level = "PETIZES",
                season = "2026/2027",
                price = BigDecimal("27.00"),
                location = "Pavilhão",
                birthYears = (2005..2020).toList(),
            ),
        )

        coach = coachRepository.save(Coach(name = "IT Coach Teams $testCounter"))
    }

    private fun createTestAthlete(name: String): Athlete {
        val parent = parentRepository.save(
            Parent(
                name = "Parent of $name",
                email = "${name.lowercase().replace(" ", ".")}@test.com",
                phone = "912000000",
                relation = ParentRelation.MAE,
                whatsAppConsent = false,
            ),
        )
        return athleteRepository.save(
            Athlete(
                name = name,
                birthDate = LocalDate.of(2016, 5, 10),
                gender = Gender.M,
                parent = parent,
            ),
        )
    }

    private fun enroll(athlete: Athlete) {
        val submission = enrollmentSubmissionRepository.save(
            EnrollmentSubmission(
                athlete = athlete,
                parent = athlete.parent,
                season = "2026/2027",
                consentCancel = true,
                consentData = true,
            ),
        )
        enrollmentRepository.save(Enrollment(submission = submission, athlete = athlete, activity = activity))
    }

    @Test
    fun `Should create a team`() {
        // Given
        val request = mapOf(
            "activityId" to activity.id.toString(),
            "name" to "Equipa A",
            "coachIds" to listOf(coach.id.toString()),
        )

        // When / Then
        mockMvc.post("/api/v1/admin/teams") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(request)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.name") { value("Equipa A") }
            jsonPath("$.sport") { value("Futsal") }
            jsonPath("$.coaches[0].name") { value(coach.name) }
            jsonPath("$.athletes") { isArray() }
        }
    }

    @Test
    fun `Should return 400 when creating team with duplicate name`() {
        // Given
        teamRepository.save(Team(name = "Equipa A", activity = activity))
        val request = mapOf(
            "activityId" to activity.id.toString(),
            "name" to "Equipa A",
        )

        // When / Then
        mockMvc.post("/api/v1/admin/teams") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(request)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should list teams by sport and season`() {
        // Given
        teamRepository.save(Team(name = "Equipa A", activity = activity, coaches = mutableSetOf(coach)))
        teamRepository.save(Team(name = "Equipa B", activity = activity))

        // When / Then
        mockMvc.get("/api/v1/admin/teams?sport=Futsal&season=2026/2027")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.activityId == '${activity.id}')]") { exists() }
            }
    }

    @Test
    fun `Should list each athlete once on a team with several coaches`() {
        // Given: two coaches and one athlete, which used to come back as one seat per coach
        val second = coachRepository.save(Coach(name = "IT Second Coach $testCounter"))
        val team = teamRepository.save(Team(name = "Equipa Dupla", activity = activity, coaches = mutableSetOf(coach, second)))
        val athlete = createTestAthlete("Seat Once $testCounter")
        teamAthleteRepository.save(
            TeamAthlete(id = TeamAthleteId(teamId = team.id!!, athleteId = athlete.id!!), team = team, athlete = athlete),
        )

        // When / Then
        mockMvc.get("/api/v1/admin/teams?sport=Futsal&season=2026/2027")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.id == '${team.id}')].athletes.length()") { value(1) }
                jsonPath("$[?(@.id == '${team.id}')].coaches.length()") { value(2) }
            }
    }

    @Test
    fun `Should list teams filtered by level`() {
        // Given
        teamRepository.save(Team(name = "Equipa Level", activity = activity))

        val otherActivity = activityRepository.save(
            Activity(
                sport = "Futsal",
                level = "BENJAMINS",
                season = "2026/2027",
                price = BigDecimal("27.00"),
                location = "Pavilhão",
                birthYears = (2005..2020).toList(),
            ),
        )
        teamRepository.save(Team(name = "Equipa Other", activity = otherActivity))

        // When / Then — filter by PETIZES should only return Equipa Level
        mockMvc.get("/api/v1/admin/teams?sport=Futsal&season=2026/2027&level=PETIZES")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(1) }
                jsonPath("$[0].name") { value("Equipa Level") }
            }
    }

    @Test
    fun `Should get team by ID`() {
        // Given
        val team = teamRepository.save(Team(name = "Equipa Z", activity = activity, coaches = mutableSetOf(coach)))

        // When / Then
        mockMvc.get("/api/v1/admin/teams/${team.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.name") { value("Equipa Z") }
                jsonPath("$.coaches[0].name") { value(coach.name) }
            }
    }

    @Test
    fun `Should return 404 for non-existent team`() {
        // When / Then
        mockMvc.get("/api/v1/admin/teams/00000000-0000-0000-0000-000000000099")
            .andExpect {
                status { isNotFound() }
            }
    }

    @Test
    fun `Should update a team`() {
        // Given
        val team = teamRepository.save(Team(name = "Old Name", activity = activity))
        val request = mapOf(
            "name" to "New Name",
            "coachIds" to listOf(coach.id.toString()),
        )

        // When / Then
        mockMvc.put("/api/v1/admin/teams/${team.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(request)
        }.andExpect {
            status { isOk() }
            jsonPath("$.name") { value("New Name") }
            jsonPath("$.coaches[0].name") { value(coach.name) }
        }
    }

    @Test
    fun `Should keep the team's own WhatsApp group, clear it, and refuse any other link`() {
        val team = teamRepository.save(Team(name = "Equipa W", activity = activity))
        fun update(link: String?) = mockMvc.put("/api/v1/admin/teams/${team.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("name" to "Equipa W", "whatsappGroupLink" to link))
        }

        update(" https://chat.whatsapp.com/AbC ").andExpect {
            status { isOk() }
            jsonPath("$.whatsappGroupLink") { value("https://chat.whatsapp.com/AbC") }
        }
        listOf("https://exemplo.pt/grupo", "http://chat.whatsapp.com/AbC", "javascript:alert(1)").forEach { link ->
            update(link).andExpect { status { isBadRequest() } }
        }
        update("").andExpect {
            status { isOk() }
            jsonPath("$.whatsappGroupLink") { value(null) }
        }
    }

    @Test
    fun `Should delete a team`() {
        // Given
        val team = teamRepository.save(Team(name = "To Delete", activity = activity))

        // When / Then
        mockMvc.delete("/api/v1/admin/teams/${team.id}")
            .andExpect {
                status { isNoContent() }
            }
    }

    @Test
    fun `Should add athletes to team`() {
        // Given
        val team = teamRepository.save(Team(name = "Team Athletes", activity = activity))
        val athlete1 = createTestAthlete("Athlete One")
        val athlete2 = createTestAthlete("Athlete Two")
        enroll(athlete1)
        enroll(athlete2)

        val request = mapOf(
            "athleteIds" to listOf(athlete1.id.toString(), athlete2.id.toString()),
            "jerseyNumbers" to mapOf(
                athlete1.id.toString() to 7,
                athlete2.id.toString() to 10,
            ),
        )

        // When / Then
        mockMvc.post("/api/v1/admin/teams/${team.id}/athletes") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(request)
        }.andExpect {
            status { isOk() }
            jsonPath("$.athletes.length()") { value(2) }
            jsonPath("$.athletes[?(@.jerseyNumber == 7)]") { exists() }
            jsonPath("$.athletes[?(@.jerseyNumber == 10)]") { exists() }
        }
    }

    @Test
    fun `Should move an athlete between teams in one step`() {
        // Given
        val from = teamRepository.save(Team(name = "Move From", activity = activity))
        val to = teamRepository.save(Team(name = "Move To", activity = activity))
        val athlete = createTestAthlete("Mover $testCounter")
        enroll(athlete)
        seat(from, athlete)

        // When / Then
        mockMvc.post("/api/v1/admin/teams/${to.id}/athletes/move") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("athleteId" to athlete.id, "fromTeamId" to from.id))
        }.andExpect {
            status { isOk() }
            jsonPath("$.athletes.length()") { value(1) }
        }
        assertFalse(teamAthleteRepository.existsByIdTeamIdAndIdAthleteId(from.id!!, athlete.id!!))
    }

    @Test
    fun `Should keep the athlete on the old team when the new one refuses them`() {
        // Given: the new team is Voleibol, where the athlete is not enrolled
        val volleyball = activityRepository.save(
            Activity(
                sport = "Voleibol",
                level = "SUB12",
                season = "2026/2027",
                price = BigDecimal("27.00"),
                location = "Pavilhão",
                birthYears = (2005..2020).toList(),
            ),
        )
        val from = teamRepository.save(Team(name = "Stay From", activity = activity))
        val to = teamRepository.save(Team(name = "Stay To", activity = volleyball))
        val athlete = createTestAthlete("Stayer $testCounter")
        enroll(athlete)
        seat(from, athlete)

        // When / Then
        mockMvc.post("/api/v1/admin/teams/${to.id}/athletes/move") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("athleteId" to athlete.id, "fromTeamId" to from.id))
        }.andExpect {
            status { isBadRequest() }
        }
        assertTrue(teamAthleteRepository.existsByIdTeamIdAndIdAthleteId(from.id!!, athlete.id!!))
    }

    @Test
    fun `Should name the athlete and the team when the athlete is no longer on it`() {
        val team = teamRepository.save(Team(name = "Petizes Nome", activity = activity))
        val athlete = createTestAthlete("Tomás Nome $testCounter")

        mockMvc.delete("/api/v1/admin/teams/${team.id}/athletes/${athlete.id}")
            .andExpect {
                status { isNotFound() }
                jsonPath("$.detail") { value(org.hamcrest.Matchers.containsString("Tomás Nome $testCounter")) }
                jsonPath("$.detail") { value(org.hamcrest.Matchers.containsString("Petizes Nome")) }
            }
    }

    private fun seat(team: Team, athlete: Athlete) {
        teamAthleteRepository.save(
            TeamAthlete(id = TeamAthleteId(teamId = team.id!!, athleteId = athlete.id!!), team = team, athlete = athlete),
        )
    }

    @Test
    fun `Should return 400 listing the athletes who are not enrolled`() {
        // Given
        val team = teamRepository.save(Team(name = "Team Not Enrolled", activity = activity))
        val athlete = createTestAthlete("Not Enrolled")

        // When / Then
        mockMvc.post("/api/v1/admin/teams/${team.id}/athletes") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("athleteIds" to listOf(athlete.id.toString())))
        }.andExpect {
            status { isBadRequest() }
            jsonPath("$.detail") { value(org.hamcrest.Matchers.containsString("Not Enrolled")) }
        }
    }

    @Test
    fun `Should remove athlete from team`() {
        // Given
        val team = teamRepository.save(Team(name = "Team Remove", activity = activity))
        val athlete = createTestAthlete("To Remove")
        teamAthleteRepository.save(
            TeamAthlete(
                id = TeamAthleteId(teamId = team.id!!, athleteId = athlete.id!!),
                team = team,
                athlete = athlete,
                jerseyNumber = 5,
            ),
        )

        // When / Then
        mockMvc.delete("/api/v1/admin/teams/${team.id}/athletes/${athlete.id}")
            .andExpect {
                status { isNoContent() }
            }
    }

    @Test
    fun `Should update jersey number`() {
        // Given
        val team = teamRepository.save(Team(name = "Team Jersey", activity = activity))
        val athlete = createTestAthlete("Jersey Player")
        teamAthleteRepository.save(
            TeamAthlete(
                id = TeamAthleteId(teamId = team.id!!, athleteId = athlete.id!!),
                team = team,
                athlete = athlete,
                jerseyNumber = 5,
            ),
        )

        val request = mapOf("jerseyNumber" to 99)

        // When / Then
        mockMvc.put("/api/v1/admin/teams/${team.id}/athletes/${athlete.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(request)
        }.andExpect {
            status { isOk() }
            jsonPath("$.athletes[0].jerseyNumber") { value(99) }
        }
    }

    @Test
    fun `Should keep the coach's position when the admin changes the number`() {
        // Given
        val team = teamRepository.save(Team(name = "Team Keep Position", activity = activity))
        val athlete = createTestAthlete("Keeps Position")
        teamAthleteRepository.save(
            TeamAthlete(
                id = TeamAthleteId(teamId = team.id!!, athleteId = athlete.id!!),
                team = team,
                athlete = athlete,
                jerseyNumber = 5,
                position = PlayerPosition.PIVOT,
            ),
        )

        // When / Then
        mockMvc.put("/api/v1/admin/teams/${team.id}/athletes/${athlete.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("jerseyNumber" to 8))
        }.andExpect {
            status { isOk() }
            jsonPath("$.athletes[0].jerseyNumber") { value(8) }
            jsonPath("$.athletes[0].position") { value("PIVOT") }
        }
    }

    @Test
    fun `Should reject a position set by the admin`() {
        // Given
        val team = teamRepository.save(Team(name = "Team Admin Position", activity = activity))
        val athlete = createTestAthlete("No Admin Position")
        teamAthleteRepository.save(
            TeamAthlete(id = TeamAthleteId(team.id!!, athlete.id!!), team = team, athlete = athlete),
        )

        // When / Then
        mockMvc.put("/api/v1/admin/teams/${team.id}/athletes/${athlete.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(mapOf("jerseyNumber" to 8, "position" to "ALA"))
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should assign coaches to team`() {
        // Given
        val team = teamRepository.save(Team(name = "Team Coach", activity = activity))
        val request = mapOf("coachIds" to listOf(coach.id.toString()))

        // When / Then
        mockMvc.put("/api/v1/admin/teams/${team.id}/coaches") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(request)
        }.andExpect {
            status { isOk() }
            jsonPath("$.coaches[0].name") { value(coach.name) }
        }
    }

    @Test
    fun `Should clear coaches from team`() {
        // Given
        val team = teamRepository.save(Team(name = "Team Uncoach", activity = activity, coaches = mutableSetOf(coach)))
        val request = mapOf("coachIds" to emptyList<String>())

        // When / Then
        mockMvc.put("/api/v1/admin/teams/${team.id}/coaches") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(request)
        }.andExpect {
            status { isOk() }
            jsonPath("$.coaches.length()") { value(0) }
        }
    }

    @Test
    fun `Should return available athletes excluding those in teams`() {
        // Given
        val athlete1 = createTestAthlete("Available Athlete")
        val athlete2 = createTestAthlete("Assigned Athlete")

        // Enroll both athletes
        val submission1 = enrollmentSubmissionRepository.save(
            EnrollmentSubmission(
                athlete = athlete1,
                parent = athlete1.parent,
                season = "2026/2027",
                consentCancel = true,
                consentData = true,
            ),
        )
        enrollmentRepository.save(Enrollment(submission = submission1, athlete = athlete1, activity = activity))

        val submission2 = enrollmentSubmissionRepository.save(
            EnrollmentSubmission(
                athlete = athlete2,
                parent = athlete2.parent,
                season = "2026/2027",
                consentCancel = true,
                consentData = true,
            ),
        )
        enrollmentRepository.save(Enrollment(submission = submission2, athlete = athlete2, activity = activity))

        // Assign athlete2 to a team
        val team = teamRepository.save(Team(name = "Team X", activity = activity))
        teamAthleteRepository.save(
            TeamAthlete(
                id = TeamAthleteId(teamId = team.id!!, athleteId = athlete2.id!!),
                team = team,
                athlete = athlete2,
                jerseyNumber = null,
            ),
        )

        // When / Then — only athlete1 should be available
        mockMvc.get("/api/v1/admin/teams/available-athletes?sport=Futsal")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(1) }
                jsonPath("$[0].name") { value("Available Athlete") }
            }
    }

    @Test
    fun `Should return available athletes filtered by level`() {
        // Given
        val athlete = createTestAthlete("Level Athlete")
        val submission = enrollmentSubmissionRepository.save(
            EnrollmentSubmission(
                athlete = athlete,
                parent = athlete.parent,
                season = "2026/2027",
                consentCancel = true,
                consentData = true,
            ),
        )
        enrollmentRepository.save(Enrollment(submission = submission, athlete = athlete, activity = activity))

        // When / Then — correct level
        mockMvc.get("/api/v1/admin/teams/available-athletes?sport=Futsal&level=PETIZES")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(1) }
                jsonPath("$[0].name") { value("Level Athlete") }
            }

        // When / Then — wrong level
        mockMvc.get("/api/v1/admin/teams/available-athletes?sport=Futsal&level=BENJAMINS")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(0) }
            }
    }
}
