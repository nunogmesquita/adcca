package pt.adcca.controller

import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Level
import pt.adcca.model.Season
import pt.adcca.model.enums.Location
import pt.adcca.model.enums.Sport
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.LevelRepository
import pt.adcca.repository.SeasonRepository
import java.math.BigDecimal

class ActivityControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var seasonRepository: SeasonRepository

    @BeforeEach
    fun setupSeason() {
        if (seasonRepository.findByName("2026/2027").isEmpty) {
            seasonRepository.save(Season(name = "2026/2027", isActive = true))
        }
    }

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var activityRepository: ActivityRepository

    @Autowired
    private lateinit var levelRepository: LevelRepository

    @Test
    fun `Should return activities for default season`() {
        // Given
        val level = levelRepository.save(Level(
            sport = Sport.FUTSAL,
            name = "IT Petizes",
            groupKey = "PETIZES",
            displayOrder = 1,
        ))
        val activity = activityRepository.save(Activity(
            sport = Sport.FUTSAL,
            level = level,
            season = "2026/2027",
            price = BigDecimal("27.00"),
            location = Location.PAVILHAO,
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
        val level = levelRepository.save(Level(
            sport = Sport.XADREZ,
            name = "IT Competição",
            groupKey = "COMPETICAO",
            displayOrder = 2,
        ))
        val activity = activityRepository.save(Activity(
            sport = Sport.XADREZ,
            level = level,
            season = "2026/2027",
            price = BigDecimal("25.00"),
            location = Location.SALA_ADCCA,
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
                jsonPath("$[?(@.id == '${activity.id}')].schedule[0].weekday") { value("Terça-feira") }
                jsonPath("$[?(@.id == '${activity.id}')].schedule[0].startTime") { value("17:15") }
            }
    }
}
