package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Season
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.SeasonRepository
import java.math.BigDecimal

class WhatsAppLinkControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var activityRepository: ActivityRepository

    @Autowired
    private lateinit var seasonRepository: SeasonRepository

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    private val testSeason = "WA-TEST"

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

    @Test
    fun `GET whatsapp-links returns all activities with their links for active season`() {
        val activity1 = activityRepository.saveAndFlush(
            Activity(
                sport = "Futsal",
                level = "WA-Petizes",
                season = testSeason,
                price = BigDecimal("30.00"),
                location = "Pavilhão",
            ).apply {
                whatsappGroupLink = "https://chat.whatsapp.com/abc123"
            },
        )
        val activity2 = activityRepository.saveAndFlush(
            Activity(
                sport = "Voleibol",
                level = "WA-Minis",
                season = testSeason,
                price = BigDecimal("28.00"),
                location = "Pavilhão",
            ),
        )

        mockMvc.get("/api/v1/admin/activities/whatsapp-links")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.activityId == '${activity1.id}')].whatsappGroupLink") {
                    value("https://chat.whatsapp.com/abc123")
                }
                jsonPath("$[?(@.activityId == '${activity1.id}')].sport") { value("Futsal") }
                jsonPath("$[?(@.activityId == '${activity1.id}')].level") { value("WA-Petizes") }
                jsonPath("$[?(@.activityId == '${activity2.id}')].whatsappGroupLink") { value(null) }
            }
    }

    @Test
    fun `GET whatsapp-links with season param filters by that season`() {
        val otherSeason = "WA-OTHER"
        seasonRepository.findByName(otherSeason).orElseGet {
            seasonRepository.saveAndFlush(Season(name = otherSeason))
        }
        activityRepository.saveAndFlush(
            Activity(
                sport = "Xadrez",
                level = "WA-Init",
                season = otherSeason,
                price = BigDecimal("20.00"),
                location = "Sala Xadrez",
            ).apply {
                whatsappGroupLink = "https://chat.whatsapp.com/other"
            },
        )

        mockMvc.get("/api/v1/admin/activities/whatsapp-links") {
            param("season", otherSeason)
        }
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.sport == 'Xadrez')].whatsappGroupLink") {
                    value("https://chat.whatsapp.com/other")
                }
            }
    }

    @Test
    fun `PUT whatsapp-link updates the link for an activity`() {
        val activity = activityRepository.saveAndFlush(
            Activity(
                sport = "Futsal",
                level = "WA-Update",
                season = testSeason,
                price = BigDecimal("30.00"),
                location = "Pavilhão",
            ),
        )

        val body = mapOf("whatsappGroupLink" to "https://chat.whatsapp.com/newlink")

        mockMvc.put("/api/v1/admin/activities/${activity.id}/whatsapp-link") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }
            .andExpect {
                status { isOk() }
                jsonPath("$.activityId") { value(activity.id.toString()) }
                jsonPath("$.whatsappGroupLink") { value("https://chat.whatsapp.com/newlink") }
                jsonPath("$.sport") { value("Futsal") }
                jsonPath("$.level") { value("WA-Update") }
            }

        // Verify persisted
        val updated = activityRepository.findById(activity.id!!).get()
        assert(updated.whatsappGroupLink == "https://chat.whatsapp.com/newlink")
    }

    @Test
    fun `PUT whatsapp-link with null clears the link`() {
        val activity = activityRepository.saveAndFlush(
            Activity(
                sport = "Futsal",
                level = "WA-Clear",
                season = testSeason,
                price = BigDecimal("30.00"),
                location = "Pavilhão",
            ).apply {
                whatsappGroupLink = "https://chat.whatsapp.com/existing"
            },
        )

        val body = mapOf("whatsappGroupLink" to null)

        mockMvc.put("/api/v1/admin/activities/${activity.id}/whatsapp-link") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }
            .andExpect {
                status { isOk() }
                jsonPath("$.whatsappGroupLink") { value(null) }
            }

        val updated = activityRepository.findById(activity.id!!).get()
        assert(updated.whatsappGroupLink == null)
    }

    @Test
    fun `PUT whatsapp-link with blank string clears the link`() {
        val activity = activityRepository.saveAndFlush(
            Activity(
                sport = "Futsal",
                level = "WA-Blank",
                season = testSeason,
                price = BigDecimal("30.00"),
                location = "Pavilhão",
            ).apply {
                whatsappGroupLink = "https://chat.whatsapp.com/existing"
            },
        )

        val body = mapOf("whatsappGroupLink" to "   ")

        mockMvc.put("/api/v1/admin/activities/${activity.id}/whatsapp-link") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }
            .andExpect {
                status { isOk() }
                jsonPath("$.whatsappGroupLink") { value(null) }
            }
    }

    @Test
    fun `PUT whatsapp-link returns 404 for unknown activity`() {
        val body = mapOf("whatsappGroupLink" to "https://chat.whatsapp.com/link")

        mockMvc.put("/api/v1/admin/activities/00000000-0000-0000-0000-000000000000/whatsapp-link") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }
            .andExpect {
                status { isNotFound() }
            }
    }

    @Test
    fun `create activity with whatsappGroupLink includes it in response`() {
        val body = mapOf(
            "season" to testSeason,
            "sport" to "Futsal",
            "level" to "WA-Create",
            "schedule" to listOf(mapOf("weekday" to "MONDAY", "startTime" to "18:00", "endTime" to "19:00")),
            "price" to 30.00,
            "location" to "Pavilhão",
            "program" to "Regular",
            "whatsappGroupLink" to "https://chat.whatsapp.com/created",
        )

        mockMvc.post("/api/v1/admin/activities") {
            contentType = MediaType.APPLICATION_JSON
            content = objectMapper.writeValueAsString(body)
        }
            .andExpect {
                status { isCreated() }
                jsonPath("$.whatsappGroupLink") { value("https://chat.whatsapp.com/created") }
                jsonPath("$.sport") { value("Futsal") }
            }
    }
}
