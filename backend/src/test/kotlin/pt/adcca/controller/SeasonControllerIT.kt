package pt.adcca.controller

import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import pt.adcca.IntegrationTestBase
import pt.adcca.service.CalendarRules
import pt.adcca.model.Season
import pt.adcca.repository.SeasonRepository

class SeasonControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var seasonRepository: SeasonRepository

    @Autowired
    private lateinit var mockMvc: MockMvc

    @BeforeEach
    fun setupSeason() {
        seasonRepository.findAll().filter { it.isActive }.forEach { it.isActive = false; seasonRepository.saveAndFlush(it) }
        val season = seasonRepository.findByName("2026/2027").orElseGet { seasonRepository.saveAndFlush(Season(name = "2026/2027")) }
        season.isActive = true
        seasonRepository.saveAndFlush(season)
    }

    @Test
    fun `Should list seasons`() {
        mockMvc.get("/api/v1/admin/seasons")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(org.hamcrest.Matchers.greaterThan(0)) }
            }
    }

    /** The start year of the latest season in the shared test database. */
    private fun latestStartYear(): Int = seasonRepository.findAll()
        .mapNotNull { runCatching { CalendarRules.seasonStartYear(it.name) }.getOrNull() }
        .max()

    private fun postSeason(name: String) = mockMvc.post("/api/v1/admin/seasons") {
        contentType = MediaType.APPLICATION_JSON
        content = """{"name": "$name"}"""
    }

    @Test
    fun `Should create the season right after the latest one`() {
        val next = latestStartYear() + 1
        postSeason("$next/${next + 1}").andExpect {
            status { isCreated() }
            jsonPath("$.name") { value("$next/${next + 1}") }
        }
    }

    @Test
    fun `Should refuse a season that skips a year, goes back, or has years apart`() {
        val latest = latestStartYear()
        postSeason("${latest + 2}/${latest + 3}").andExpect {
            status { isBadRequest() }
            jsonPath("$.detail") { value("A nova época tem de ser ${latest + 1}/${latest + 2}, a seguir a $latest/${latest + 1}.") }
        }
        postSeason("${latest - 5}/${latest - 4}").andExpect { status { isBadRequest() } }
        postSeason("${latest + 1}/${latest + 3}").andExpect { status { isBadRequest() } }
    }
}
