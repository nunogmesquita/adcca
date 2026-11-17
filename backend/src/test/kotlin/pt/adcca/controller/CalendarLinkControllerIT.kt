package pt.adcca.controller

import java.math.BigDecimal
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Season
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.SeasonRepository

class CalendarLinkControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var activityRepository: ActivityRepository

    @Autowired
    private lateinit var seasonRepository: SeasonRepository

    private val testSeason = "CAL-TEST"

    @BeforeEach
    fun setup() {
        seasonRepository.findAll().filter { it.isActive }.forEach {
            it.isActive = false
            seasonRepository.saveAndFlush(it)
        }
        val season = seasonRepository.findByName(testSeason).orElseGet {
            seasonRepository.saveAndFlush(Season(name = testSeason))
        }
        season.isActive = true
        seasonRepository.saveAndFlush(season)
    }

    private fun activity(level: String, link: String? = null) = activityRepository.saveAndFlush(
        Activity(
            sport = "Futsal",
            level = level,
            season = testSeason,
            price = BigDecimal("30.00"),
            location = "Pavilhão",
        ).apply { googleCalendarLink = link },
    )

    private fun put(id: Any?, link: String?) = mockMvc.put("/api/v1/admin/activities/$id/calendar-link") {
        contentType = MediaType.APPLICATION_JSON
        content = if (link == null) """{ "googleCalendarLink": null }""" else """{ "googleCalendarLink": "$link" }"""
    }

    @Test
    fun `lists the active season's activities with their calendar links`() {
        val withLink = activity("CAL-Petizes", "https://calendar.google.com/calendar/u/0?cid=abc")
        val without = activity("CAL-Minis")

        mockMvc.get("/api/v1/admin/activities/calendar-links").andExpect {
            status { isOk() }
            jsonPath("$[?(@.activityId == '${withLink.id}')].googleCalendarLink") {
                value("https://calendar.google.com/calendar/u/0?cid=abc")
            }
            jsonPath("$[?(@.activityId == '${withLink.id}')].level") { value("CAL-Petizes") }
            jsonPath("$[?(@.activityId == '${without.id}')].googleCalendarLink") { value(null) }
        }
    }

    @Test
    fun `sets, clears and refuses a link that is not https`() {
        val activity = activity("CAL-Benjamins")

        put(activity.id, " https://calendar.google.com/x ").andExpect {
            status { isOk() }
            jsonPath("$.googleCalendarLink") { value("https://calendar.google.com/x") }
        }
        put(activity.id, "javascript:alert(1)").andExpect { status { isBadRequest() } }
        put(activity.id, "   ").andExpect {
            status { isOk() }
            jsonPath("$.googleCalendarLink") { value(null) }
        }
    }

    @Test
    fun `answers 404 for an unknown activity`() {
        put("00000000-0000-0000-0000-000000000000", null).andExpect { status { isNotFound() } }
    }
}
