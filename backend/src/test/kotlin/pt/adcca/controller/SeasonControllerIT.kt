package pt.adcca.controller

import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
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

    @Test
    fun `Should create a new season`() {
        mockMvc.post("/api/v1/admin/seasons") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"name": "2028/2029"}"""
        }.andExpect {
            status { isCreated() }
            jsonPath("$.name") { value("2028/2029") }
        }
    }

    @Test
    fun `Should update safe season metadata when name is unchanged`() {
        val season = seasonRepository.saveAndFlush(Season(name = "2030/2031"))

        mockMvc.put("/api/v1/admin/seasons/${season.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"name": "2030/2031", "googleCalendarId": "cal-xyz"}"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.name") { value("2030/2031") }
        }
    }

    @Test
    fun `Should reject renaming a season`() {
        val season = seasonRepository.saveAndFlush(Season(name = "2031/2032"))

        mockMvc.put("/api/v1/admin/seasons/${season.id}") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"name": "2032/2033"}"""
        }.andExpect {
            status { isBadRequest() }
        }
    }
}
