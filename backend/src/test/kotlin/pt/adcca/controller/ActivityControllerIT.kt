package pt.adcca.controller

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
import java.math.BigDecimal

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
}
