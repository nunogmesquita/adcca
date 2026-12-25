package pt.adcca.controller

import com.fasterxml.jackson.databind.ObjectMapper
import java.math.BigDecimal
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Season
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.SeasonRepository

class AdminActivityControllerIT : IntegrationTestBase() {

    @Autowired
    private lateinit var seasonRepository: SeasonRepository

    @Autowired
    private lateinit var mockMvc: MockMvc

    @Autowired
    private lateinit var activityRepository: ActivityRepository

    @Autowired
    private lateinit var objectMapper: ObjectMapper

    @Autowired
    private lateinit var teamRepository: pt.adcca.repository.TeamRepository

    @BeforeEach
    fun setupSeason() {
        seasonRepository.findAll().filter { it.isActive }.forEach { it.isActive = false; seasonRepository.saveAndFlush(it) }
        val season = seasonRepository.findByName("2026/2027").orElseGet { seasonRepository.saveAndFlush(Season(name = "2026/2027")) }
        season.isActive = true
        seasonRepository.saveAndFlush(season)
        if (activityRepository.findBySeasonAndSportAndLevel("2026/2027", "Futsal", "PETIZES").isEmpty()) {
            activityRepository.save(
                Activity(
                    sport = "Futsal",
                    level = "PETIZES",
                    season = "2026/2027",
                    price = BigDecimal("30.00"),
                    location = "Pavilhão",
                    program = "Regular",
                ),
            )
        }
    }

    @Test
    fun `Should return activities list for admin`() {
        val activity = activityRepository.save(Activity(
            sport = "Voleibol",
            level = "IT Admin Minis",
            season = "2026/2027",
            price = BigDecimal("27.00"),
            location = "Pavilhão",
        ))

        mockMvc.get("/api/v1/admin/activities")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.id == '${activity.id}')]") { exists() }
                jsonPath("$[?(@.id == '${activity.id}')].sport") { value("Voleibol") }
            }
    }

    @Test
    fun `Should return single activity by ID`() {
        val activity = activityRepository.save(Activity(
            sport = "Xadrez",
            level = "IT Admin Xadrez",
            season = "2026/2027",
            price = BigDecimal("25.00"),
            location = "Sala Xadrez",
        ))

        mockMvc.get("/api/v1/admin/activities/${activity.id}")
            .andExpect {
                status { isOk() }
                jsonPath("$.sport") { value("Xadrez") }
                jsonPath("$.id") { value(activity.id.toString()) }
            }
    }

    @Test
    fun `Should return 404 for unknown activity ID`() {
        mockMvc.get("/api/v1/admin/activities/00000000-0000-0000-0000-000000000000")
            .andExpect {
                status { isNotFound() }
            }
    }

    @Test
    fun `Should store and return the Google Calendar link of a new activity`() {
        mockMvc.post("/api/v1/admin/activities") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"season":"2026/2027","sport":"Futsal","level":"IT Calendario","price":27,
                "location":"Pavilhao","program":"Regular","waitlistEnabled":false,"birthYears":[2017],"schoolYears":[],
                "googleCalendarLink":" https://calendar.google.com/calendar/u/0?cid=abc ",
                "schedule":[{"weekday":"MONDAY","startTime":"18:00","endTime":"19:00"}]}"""
        }.andExpect {
            status { isCreated() }
            jsonPath("$.googleCalendarLink") { value("https://calendar.google.com/calendar/u/0?cid=abc") }
        }
    }

    @Test
    fun `Should keep the share of the court of each training`() {
        mockMvc.post("/api/v1/admin/activities") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"season":"2026/2027","sport":"Futsal","level":"IT Espaco","price":27,
                "location":"Pavilhao","program":"Regular","waitlistEnabled":false,"birthYears":[2012],"schoolYears":[],
                "schedule":[{"weekday":"MONDAY","startTime":"18:00","endTime":"19:00","courtShare":"HALF"},
                    {"weekday":"FRIDAY","startTime":"18:00","endTime":"19:00"}]}"""
        }.andExpect {
            status { isCreated() }
            jsonPath("$.schedule[0].courtShare") { value("HALF") }
            jsonPath("$.schedule[1].courtShare") { value(null) }
        }
    }

    @Test
    fun `Should reject a Google Calendar link that is not https`() {
        mockMvc.post("/api/v1/admin/activities") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"season":"2026/2027","sport":"Futsal","level":"IT Calendario Mau","price":27,
                "location":"Pavilhao","program":"Regular","waitlistEnabled":false,"birthYears":[2017],"schoolYears":[],
                "googleCalendarLink":"javascript:alert(1)",
                "schedule":[{"weekday":"MONDAY","startTime":"18:00","endTime":"19:00"}]}"""
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `Should reject an activity with no schedule`() {
        mockMvc.post("/api/v1/admin/activities") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"season":"2026/2027","sport":"Futsal","level":"IT Sem Horario","price":27,
                "location":"Pavilhao","program":"Regular","waitlistEnabled":false,"birthYears":[2017],"schoolYears":[],
                "schedule":[]}"""
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `Should reject a schedule time that is not HH mm`() {
        mockMvc.post("/api/v1/admin/activities") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"season":"2026/2027","sport":"Futsal","level":"IT Horario","price":27,
                "location":"Pavilhao","program":"Regular","waitlistEnabled":false,"birthYears":[2017],"schoolYears":[],
                "schedule":[{"weekday":"MONDAY","startTime":"","endTime":"18:00"}]}"""
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `Should reject a schedule that ends before it starts`() {
        mockMvc.post("/api/v1/admin/activities") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"season":"2026/2027","sport":"Futsal","level":"IT Horario","price":27,
                "location":"Pavilhao","program":"Regular","waitlistEnabled":false,"birthYears":[2017],"schoolYears":[],
                "schedule":[{"weekday":"MONDAY","startTime":"19:00","endTime":"18:00"}]}"""
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `Should answer 409 ACTIVITY_DUPLICATE for the same sport, level, location and schedule`() {
        val body = """{"season":"2026/2027","sport":"Futsal","level":"IT Duplicada","price":27,
            "location":"Pavilhao","program":"Regular","waitlistEnabled":false,"birthYears":[2017],"schoolYears":[],
            "schedule":[{"weekday":"MONDAY","startTime":"17:00","endTime":"18:00"}]}"""
        mockMvc.post("/api/v1/admin/activities") {
            contentType = MediaType.APPLICATION_JSON
            content = body
        }.andExpect { status { isCreated() } }

        mockMvc.post("/api/v1/admin/activities") {
            contentType = MediaType.APPLICATION_JSON
            content = body
        }.andExpect {
            status { isConflict() }
            jsonPath("$.code") { value("ACTIVITY_DUPLICATE") }
        }
    }

    // --- Sports ---

    @Test
    fun `Should list sports`() {
        mockMvc.get("/api/v1/admin/sports")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(org.hamcrest.Matchers.greaterThan(0)) }
            }
    }

    @Test
    fun `Should create and delete a sport`() {
        mockMvc.post("/api/v1/admin/sports") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"name": "Rugby"}"""
        }.andExpect {
            status { isCreated() }
            jsonPath("$.sport") { value("Rugby") }
        }

        mockMvc.delete("/api/v1/admin/sports/Rugby")
            .andExpect { status { isNoContent() } }
    }

    @Test
    fun `Should return 400 when creating duplicate sport`() {
        mockMvc.post("/api/v1/admin/sports") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"name": "Futsal"}"""
        }.andExpect {
            status { isBadRequest() }
        }
    }

    // --- Locations ---

    @Test
    fun `Should list locations`() {
        mockMvc.get("/api/v1/admin/locations")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(org.hamcrest.Matchers.greaterThan(0)) }
            }
    }

    @Test
    fun `Should create and delete a location`() {
        mockMvc.post("/api/v1/admin/locations") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"name": "Campo Exterior"}"""
        }.andExpect {
            status { isCreated() }
            jsonPath("$.location") { value("Campo Exterior") }
        }

        mockMvc.delete("/api/v1/admin/locations/Campo Exterior")
            .andExpect { status { isNoContent() } }
    }

    // --- Programs ---

    @Test
    fun `Should list programs`() {
        mockMvc.get("/api/v1/admin/programs")
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(org.hamcrest.Matchers.greaterThan(0)) }
            }
    }

    @Test
    fun `Should create and delete a program`() {
        mockMvc.post("/api/v1/admin/programs") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"name": "Intensivo"}"""
        }.andExpect {
            status { isCreated() }
            jsonPath("$.program") { value("Intensivo") }
        }

        mockMvc.delete("/api/v1/admin/programs/Intensivo")
            .andExpect { status { isNoContent() } }
    }

    @Test
    fun `an activity with a team is only deleted with the explicit force and its typed name`() {
        val level = "L${System.nanoTime()}"
        val activity = activityRepository.save(
            Activity(sport = "Futsal", level = level, season = "2026/2027", price = BigDecimal("30.00"), location = "Pavilhão"),
        )
        teamRepository.saveAndFlush(pt.adcca.model.Team(name = "$level A", activity = activity))

        mockMvc.get("/api/v1/admin/activities/${activity.id}/deletion-impact").andExpect {
            status { isOk() }
            jsonPath("$.teams") { value(1) }
            jsonPath("$.hasHistory") { value(true) }
            jsonPath("$.confirmationName") { value("Futsal $level") }
        }
        mockMvc.delete("/api/v1/admin/activities/${activity.id}").andExpect {
            jsonPath("$.deleted") { value(false) }
        }
        mockMvc.delete("/api/v1/admin/activities/${activity.id}?force=true&confirm=Futsal").andExpect {
            status { isBadRequest() }
        }
        org.junit.jupiter.api.Assertions.assertTrue(activityRepository.existsById(activity.id!!))

        mockMvc.delete("/api/v1/admin/activities/${activity.id}?force=true&confirm=futsal ${level.lowercase()}")
            .andExpect { status { isOk() } }
        org.junit.jupiter.api.Assertions.assertFalse(activityRepository.existsById(activity.id!!))
    }
}
