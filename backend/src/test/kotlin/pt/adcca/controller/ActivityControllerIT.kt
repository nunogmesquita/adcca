package pt.adcca.controller

import java.math.BigDecimal
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Season
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.SeasonRepository

class ActivityControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var seasonRepository: SeasonRepository

    @BeforeEach
    fun setupSeason() {
        seasonRepository.findAll().filter { it.isActive }.forEach { it.isActive = false; seasonRepository.saveAndFlush(it) }
        val season = seasonRepository.findByName("2026/2027").orElseGet { seasonRepository.saveAndFlush(Season(name = "2026/2027")) }
        season.isActive = true
        seasonRepository.saveAndFlush(season)
    }

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var activityRepository: ActivityRepository

    @Test
    fun `Should return activities for default season`() {
        val activity = activityRepository.save(Activity(
            sport = "Futsal",
            level = "IT Petizes",
            season = "2026/2027",
            price = BigDecimal("27.00"),
            location = "Pavilhão",
        ))

        // When / Then
        mockMvc.get("/api/v1/activities/all")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.id == '${activity.id}')]") { exists() }
                jsonPath("$[?(@.id == '${activity.id}')].sport") { value("Futsal") }
                jsonPath("$[?(@.id == '${activity.id}')].price") { value(27.0) }
            }
    }

    @Test
    fun `Should show the public only what Horarios needs`() {
        val activity = activityRepository.save(Activity(
            sport = "Futsal",
            level = "IT Infantis",
            season = "2026/2027",
            price = BigDecimal("28.00"),
            location = "Pavilhão",
            whatsappGroupLink = "https://chat.whatsapp.com/members-only",
            googleCalendarLink = "https://calendar.google.com/members-only",
            maxAthletes = 20,
        ))

        mockMvc.get("/api/v1/activities/all?season=2026/2027")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.id == '${activity.id}')].level") { value("IT Infantis") }
                jsonPath("$[?(@.id == '${activity.id}')].whatsappGroupLink") { doesNotExist() }
                jsonPath("$[?(@.id == '${activity.id}')].googleCalendarLink") { doesNotExist() }
                jsonPath("$[?(@.id == '${activity.id}')].maxAthletes") { doesNotExist() }
                jsonPath("$[?(@.id == '${activity.id}')].enrolledAthleteCount") { doesNotExist() }
                jsonPath("$[?(@.id == '${activity.id}')].coachId") { doesNotExist() }
                jsonPath("$[?(@.id == '${activity.id}')].kitName") { doesNotExist() }
            }
    }

    @Autowired
    private lateinit var teamRepository: pt.adcca.repository.TeamRepository

    @Test
    fun `Should list an activity's timetable team by team when its teams train on their own days`() {
        val activity = activityRepository.save(Activity(
            sport = "Futsal",
            level = "IT Duas Equipas",
            season = "2026/2027",
            price = BigDecimal("28.00"),
            location = "Pavilhão",
            schedule = listOf(
                pt.adcca.model.ScheduleSlot(pt.adcca.model.enums.Weekday.MONDAY, "18:15", "19:15"),
                pt.adcca.model.ScheduleSlot(pt.adcca.model.enums.Weekday.MONDAY, "19:15", "20:15"),
            ),
        ))
        teamRepository.save(pt.adcca.model.Team(
            name = "B", activity = activity,
            schedule = listOf(pt.adcca.model.ScheduleSlot(pt.adcca.model.enums.Weekday.MONDAY, "19:15", "20:15")),
        ))
        teamRepository.save(pt.adcca.model.Team(
            name = "A", activity = activity,
            schedule = listOf(pt.adcca.model.ScheduleSlot(pt.adcca.model.enums.Weekday.MONDAY, "18:15", "19:15")),
        ))

        mockMvc.get("/api/v1/activities?season=2026/2027")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.level == 'IT Duas Equipas')].scheduleOptions[0].team") { value("A") }
                jsonPath("$[?(@.level == 'IT Duas Equipas')].scheduleOptions[0].slots[0].startTime") { value("18:15") }
                jsonPath("$[?(@.level == 'IT Duas Equipas')].scheduleOptions[1].team") { value("B") }
                jsonPath("$[?(@.level == 'IT Duas Equipas')].scheduleOptions.length()") { value(2) }
            }
    }

    @Test
    fun `Should return empty list for unknown season`() {
        // When / Then
        mockMvc.get("/api/v1/activities/all?season=2099/2100")
            .andExpect {
                status { isOk() }
                jsonPath("$") { isArray() }
                jsonPath("$.length()") { value(0) }
            }
    }

    @Test
    fun `Should return activity details with schedule`() {
        // Given
        val activity = activityRepository.save(Activity(
            sport = "Xadrez",
            level = "IT Competição",
            season = "2026/2027",
            price = BigDecimal("25.00"),
            location = "Sala ADCCA",
            schedule = listOf(
                pt.adcca.model.ScheduleSlot(
                    weekday = pt.adcca.model.enums.Weekday.TUESDAY,
                    startTime = "17:15",
                    endTime = "18:15",
                ),
            ),
        ))

        // When / Then
        mockMvc.get("/api/v1/activities/all?season=2026/2027")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.id == '${activity.id}')].schedule[0].weekday") { value("TUESDAY") }
                jsonPath("$[?(@.id == '${activity.id}')].schedule[0].startTime") { value("17:15") }
            }
    }

    @Autowired private lateinit var parentRepository: pt.adcca.repository.ParentRepository
    @Autowired private lateinit var athleteRepository: pt.adcca.repository.AthleteRepository
    @Autowired private lateinit var submissionRepository: pt.adcca.repository.EnrollmentSubmissionRepository
    @Autowired private lateinit var enrollmentRepository: pt.adcca.repository.EnrollmentRepository

    @Test
    fun `Should tell the form which groups are full and whether they take a waiting list`() {
        val full = activityRepository.save(
            Activity(
                sport = "Futsal", level = "IT Lotado", season = "2026/2027", price = BigDecimal("27.00"),
                location = "Pavilhão", maxAthletes = 1, waitlistEnabled = true,
            ),
        )
        activityRepository.save(
            Activity(
                sport = "Futsal", level = "IT Livre", season = "2026/2027", price = BigDecimal("27.00"),
                location = "Pavilhão", maxAthletes = 5,
            ),
        )
        val parent = parentRepository.save(
            pt.adcca.model.Parent(name = "P", email = "full-${System.nanoTime()}@t.com", relation = pt.adcca.model.enums.ParentRelation.PAI),
        )
        val athlete = athleteRepository.save(
            pt.adcca.model.Athlete(name = "A", birthDate = java.time.LocalDate.of(2015, 1, 1), gender = pt.adcca.model.enums.Gender.M, parent = parent),
        )
        val submission = submissionRepository.save(
            pt.adcca.model.EnrollmentSubmission(athlete = athlete, parent = parent, season = "2026/2027", consentCancel = true, consentData = true),
        )
        enrollmentRepository.save(
            pt.adcca.model.Enrollment(submission = submission, athlete = athlete, activity = full, status = pt.adcca.model.EnrollmentStatus.ACTIVE),
        )

        mockMvc.get("/api/v1/activities").andExpect {
            status { isOk() }
            jsonPath("$[?(@.level == 'IT Lotado')].full") { value(true) }
            jsonPath("$[?(@.level == 'IT Lotado')].waitlistEnabled") { value(true) }
            jsonPath("$[?(@.level == 'IT Livre')].full") { value(false) }
            jsonPath("$[?(@.level == 'IT Livre')].waitlistEnabled") { value(false) }
        }
    }
}
