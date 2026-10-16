package pt.adcca.controller

import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase

class SeasonBlackoutIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc

    private val path = "/api/v1/admin/season-blackouts?season=2026/2027"

    @Test
    fun `the first listing writes the national holidays of the season, once`() {
        mockMvc.get(path).andExpect {
            status { isOk() }
            jsonPath("$[?(@.name=='Natal')].startDate") { value("2026-12-25") }
            jsonPath("$[?(@.name=='Dia da Liberdade')].startDate") { value("2027-04-25") }
            jsonPath("$[?(@.name=='Carnaval')].startDate") { value("2027-02-09") }
            // Outside Sep 2026 - Aug 2027:
            jsonPath("$[?(@.startDate=='2026-08-15')]") { isEmpty() }
            jsonPath("$[?(@.startDate=='2027-10-05')]") { isEmpty() }
        }
        val first = mockMvc.get(path).andReturn().response.contentAsString
        val second = mockMvc.get(path).andReturn().response.contentAsString
        assert(first == second)
    }

    @Test
    fun `an admin adds, edits and removes a school break`() {
        val created = mockMvc.post(path.replace("season-blackouts?", "season-blackouts?")) {
            contentType = MediaType.APPLICATION_JSON
            content = """{"name":"Pausa do Natal","startDate":"2026-12-19","endDate":"2027-01-03"}"""
        }.andExpect {
            status { isCreated() }
            jsonPath("$.kind") { value("SCHOOL_BREAK") }
        }.andReturn().response.contentAsString
        val id = Regex("\"id\":\"([^\"]+)\"").find(created)!!.groupValues[1]

        mockMvc.put("/api/v1/admin/season-blackouts/$id") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"name":"Interrupção do Natal","startDate":"2026-12-18","endDate":"2027-01-04"}"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.name") { value("Interrupção do Natal") }
            jsonPath("$.startDate") { value("2026-12-18") }
        }

        mockMvc.delete("/api/v1/admin/season-blackouts/$id").andExpect { status { isNoContent() } }
        mockMvc.get(path).andExpect { jsonPath("$[?(@.name=='Interrupção do Natal')]") { isEmpty() } }
    }

    @Test
    fun `a holiday can be removed`() {
        val holidays = mockMvc.get(path).andReturn().response.contentAsString
        val id = Regex("\"id\":\"([^\"]+)\"[^}]*\"name\":\"Natal\"").find(holidays)!!.groupValues[1]
        mockMvc.delete("/api/v1/admin/season-blackouts/$id").andExpect { status { isNoContent() } }
    }

    @Test
    fun `dates must be in order and the season well formed`() {
        mockMvc.post(path) {
            contentType = MediaType.APPLICATION_JSON
            content = """{"name":"X","startDate":"2027-01-05","endDate":"2027-01-01"}"""
        }.andExpect { status { isBadRequest() } }
        mockMvc.get("/api/v1/admin/season-blackouts?season=2026-27").andExpect { status { isBadRequest() } }
        mockMvc.post(path) {
            contentType = MediaType.APPLICATION_JSON
            content = """{"name":"","startDate":"2027-01-01","endDate":"2027-01-02"}"""
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `an unknown blackout is not found`() {
        mockMvc.delete("/api/v1/admin/season-blackouts/00000000-0000-0000-0000-000000000000")
            .andExpect { status { isNotFound() } }
    }
}
