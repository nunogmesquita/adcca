package pt.adcca.controller

import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Season
import pt.adcca.repository.SeasonRepository

class PublicSeasonControllerIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc
    @Autowired private lateinit var seasonRepository: SeasonRepository

    @Test
    fun `active season includes its end date from the season-end setting`() {
        seasonRepository.findAll().filter { it.isActive }.forEach { it.isActive = false; seasonRepository.saveAndFlush(it) }
        val season = seasonRepository.findByName("2026/2027").orElseGet { seasonRepository.saveAndFlush(Season(name = "2026/2027")) }
        season.isActive = true
        seasonRepository.saveAndFlush(season)

        mockMvc.get("/api/v1/seasons/active").andExpect {
            status { isOk() }
            jsonPath("$.name") { value("2026/2027") }
            jsonPath("$.endDate") { exists() }
        }
    }
}
