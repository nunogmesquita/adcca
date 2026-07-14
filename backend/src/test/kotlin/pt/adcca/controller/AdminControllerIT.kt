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

class AdminControllerIT : IntegrationTestBase() {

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
    fun `Should return activities list for admin`() {
        // Given
        val level = levelRepository.save(Level(
            sport = Sport.VOLEIBOL,
            name = "IT Admin Minis",
            groupKey = "MINIS",
            displayOrder = 1,
        ))
        activityRepository.save(Activity(
            code = "IT-ADM1",
            sport = Sport.VOLEIBOL,
            level = level,
            season = "2026/2027",
            price = BigDecimal("27.00"),
            location = Location.PAVILHAO,
        ))

        // When / Then
        mockMvc.get("/api/v1/admin/activities")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.code == 'IT-ADM1')]") { exists() }
                jsonPath("$[?(@.code == 'IT-ADM1')].sport") { value("Voleibol") }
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
        val level = levelRepository.save(Level(
            sport = Sport.XADREZ,
            name = "IT Admin Xadrez",
            groupKey = "XADREZ",
            displayOrder = 1,
        ))
        val activity = activityRepository.save(Activity(
            code = "IT-ADM2",
            sport = Sport.XADREZ,
            level = level,
            season = "2026/2027",
            price = BigDecimal("25.00"),
            location = Location.SALA_XADREZ,
        ))

        // When / Then
        mockMvc.get("/api/v1/admin/activities/${activity.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.code") { value("IT-ADM2") }
                jsonPath("$.sport") { value("Xadrez") }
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
}
