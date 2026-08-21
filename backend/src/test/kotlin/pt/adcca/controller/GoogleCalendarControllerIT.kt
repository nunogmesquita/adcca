package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
import pt.adcca.model.AssociationSettings
import pt.adcca.model.GoogleCalendarEditor
import pt.adcca.model.Season
import pt.adcca.repository.AssociationSettingsRepository
import pt.adcca.repository.GoogleCalendarEditorRepository
import pt.adcca.repository.SeasonRepository

class GoogleCalendarControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Autowired
    private lateinit var settingsRepository: AssociationSettingsRepository

    @Autowired
    private lateinit var editorRepository: GoogleCalendarEditorRepository

    @Autowired
    private lateinit var seasonRepository: SeasonRepository

    // --- Settings ---

    @Test
    fun `Should return calendar settings`() {
        ensureSettings()

        mockMvc.get("/api/v1/admin/google-calendar/settings")
            .andExpect {
                status { isOk() }
                jsonPath("$.enabled") { value(false) }
                jsonPath("$.calendarSports") { isArray() }
            }
    }

    @Test
    fun `Should update revoke setting`() {
        ensureSettings()

        val body = mapOf("revokeCalendarOnCancel" to true)

        mockMvc.put("/api/v1/admin/google-calendar/settings") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isOk() }
            jsonPath("$.revokeCalendarOnCancel") { value(true) }
        }
    }

    // --- Editors ---

    @Test
    fun `Should list editors`() {
        mockMvc.get("/api/v1/admin/google-calendar/editors")
            .andExpect {
                status { isOk() }
                jsonPath("$") { isArray() }
            }
    }

    @Test
    fun `Should add editor`() {
        val email = "editor-${System.nanoTime()}@adcca.pt"
        val body = mapOf("email" to email)

        mockMvc.post("/api/v1/admin/google-calendar/editors") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isCreated() }
            jsonPath("$.email") { value(email) }
            jsonPath("$.id") { exists() }
        }
    }

    @Test
    fun `Should return 400 when adding duplicate editor`() {
        val email = "dup-editor-${System.nanoTime()}@adcca.pt"
        editorRepository.save(GoogleCalendarEditor(email = email))

        val body = mapOf("email" to email)

        mockMvc.post("/api/v1/admin/google-calendar/editors") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }.andExpect {
            status { isBadRequest() }
        }
    }

    @Test
    fun `Should remove editor`() {
        val email = "remove-editor-${System.nanoTime()}@adcca.pt"
        editorRepository.save(GoogleCalendarEditor(email = email))

        mockMvc.delete("/api/v1/admin/google-calendar/editors/$email")
            .andExpect {
                status { isNoContent() }
            }
    }

    @Test
    fun `Should return 404 when removing non-existent editor`() {
        mockMvc.delete("/api/v1/admin/google-calendar/editors/nonexistent@example.com")
            .andExpect {
                status { isNotFound() }
            }
    }

    // --- Team Calendar ---

    @Test
    fun `Should return 404 for team calendar when team does not exist`() {
        mockMvc.get("/api/v1/admin/google-calendar/teams/00000000-0000-0000-0000-000000000000/calendar")
            .andExpect {
                status { isNotFound() }
            }
    }

    // --- Season Calendar ---

    @Test
    fun `Should return season calendar when active season exists`() {
        ensureSeason()

        mockMvc.get("/api/v1/admin/google-calendar/season/calendar")
            .andExpect {
                status { isOk() }
                jsonPath("$.seasonName") { exists() }
            }
    }

    private fun ensureSettings() {
        if (!settingsRepository.existsById(1L)) {
            settingsRepository.save(AssociationSettings())
        }
    }

    private fun ensureSeason() {
        if (seasonRepository.findByIsActiveTrue().isEmpty) {
            seasonRepository.save(Season(name = "2025/2026", isActive = true))
        }
    }
}
