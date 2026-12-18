package pt.adcca.controller

import java.math.BigDecimal
import java.time.LocalDate
import org.hamcrest.Matchers.containsString
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import org.springframework.test.web.servlet.setup.DefaultMockMvcBuilder
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.web.context.WebApplicationContext
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Coach
import pt.adcca.model.ScheduleSlot
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.model.enums.Weekday
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamRepository

/** A team's calendar over HTTP, as a coach of that team. */
class TeamCalendarIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var teamRepository: TeamRepository

    private lateinit var mvc: MockMvc
    private lateinit var team: Team
    private lateinit var foreign: Team

    private val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        seasonRepository.saveAndFlush(Season(name = "2026/2027").apply { isActive = true })
        val me = coachRepository.save(Coach(name = "Cal Me").apply { cognitoSub = "team-calendar-sub" })
        team = teamOf("Iniciados A", me)
        foreign = teamOf("Juvenis", coachRepository.save(Coach(name = "Cal Other")))
    }

    @Test
    fun `settings default to September through July until the coach confirms them`() {
        mvc.get("${base(team)}/settings") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.configured") { value(false) }
            jsonPath("$.trainingStart") { value("2026-09-01") }
            jsonPath("$.trainingEnd") { value("2027-07-31") }
        }
        put(
            "${base(team)}/settings",
            """{"trainingStart":"2026-09-14","trainingEnd":"2027-06-30"}""",
        ).andExpect {
            status { isOk() }
            jsonPath("$.configured") { value(true) }
            jsonPath("$.trainingStart") { value("2026-09-14") }
        }
    }

    @Test
    fun `an inverted training period is refused`() {
        put("${base(team)}/settings", """{"trainingStart":"2027-01-10","trainingEnd":"2027-01-01"}""")
            .andExpect { status { isBadRequest() } }
    }

    @Test
    fun `generating creates the trainings of the schedule, skipping blackouts, and is repeatable`() {
        put("${base(team)}/settings", """{"trainingStart":"2026-12-14","trainingEnd":"2027-01-08"}""")
        // Christmas week off for this team only; 25 Dec and 1 Jan are national holidays.
        post("${base(team)}/blackouts", """{"name":"Natal","startDate":"2026-12-21","endDate":"2026-12-24"}""")
            .andExpect { status { isCreated() } }

        post("${base(team)}/generate", "").andExpect {
            status { isOk() }
            // Tue/Thu 15,17 Dec; 22,24 off (team); 29,31 Dec; 5,7 Jan; nothing on 1 Jan (Friday anyway).
            jsonPath("$.created") { value(6) }
        }
        post("${base(team)}/generate", "").andExpect { jsonPath("$.created") { value(0) } }

        mvc.get("${base(team)}?from=2026-12-01&to=2027-01-31") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.events.length()") { value(6) }
            jsonPath("$.events[0].utNumber") { value(1) }
            jsonPath("$.events[5].utNumber") { value(6) }
            jsonPath("$.events[0].location") { value("Pavilhão") }
            jsonPath("$.events[0].startsAt") { value("2026-12-15T18:00:00Z") }
            jsonPath("$.blackouts[?(@.name=='Natal' && @.teamId)]") { isNotEmpty() }
            jsonPath("$.settings.generatedAt") { isNotEmpty() }
        }
    }

    @Test
    fun `an activity's start date is the first training and the season ends on 31 July`() {
        val activity = team.activity
        activity.startDate = LocalDate.of(2026, 10, 13)
        activityRepository.saveAndFlush(activity)

        mvc.get("${base(team)}/settings") { with(coachJwt) }.andExpect {
            jsonPath("$.configured") { value(false) }
            jsonPath("$.trainingStart") { value("2026-10-13") }
            jsonPath("$.trainingEnd") { value("2027-07-31") }
        }

        // Generating without the coach choosing any dates.
        post("${base(team)}/generate", "").andExpect { status { isOk() } }

        mvc.get("${base(team)}?from=2026-09-01&to=2026-10-18") { with(coachJwt) }.andExpect {
            // Tuesday 13 and Thursday 15 October; nothing in September.
            jsonPath("$.events.length()") { value(2) }
            jsonPath("$.events[0].startsAt") { value("2026-10-13T17:00:00Z") }
        }
    }

    @Test
    fun `national holidays show on the calendar and keep their trainings for the coach to decide`() {
        put("${base(team)}/settings", """{"trainingStart":"2026-11-30","trainingEnd":"2026-12-11"}""")

        post("${base(team)}/generate", "").andExpect {
            status { isOk() }
            // Tue/Thu: 1 and 8 Dec are holidays but still get their trainings, with 3 and 10 Dec.
            jsonPath("$.created") { value(4) }
        }

        mvc.get("${base(team)}?from=2026-12-01&to=2026-12-31") { with(coachJwt) }.andExpect {
            status { isOk() }
            // 1, 8 and 25 December, club-wide.
            jsonPath("$.blackouts.length()") { value(3) }
            jsonPath("$.blackouts[0].kind") { value("HOLIDAY") }
            jsonPath("$.blackouts[1].name") { value("Imaculada Conceição") }
            jsonPath("$.blackouts[2].startDate") { value("2026-12-25") }
            jsonPath("$.blackouts[2].teamId") { value(null) }
        }
    }

    @Test
    fun `a later schedule change never rewrites the calendar`() {
        put("${base(team)}/settings", """{"trainingStart":"2026-10-12","trainingEnd":"2026-10-18"}""")
        post("${base(team)}/generate", "").andExpect { jsonPath("$.created") { value(2) } }

        val activity = team.activity
        activity.schedule = listOf(ScheduleSlot(Weekday.MONDAY, "17:00", "18:00"))
        activityRepository.saveAndFlush(activity)

        mvc.get("${base(team)}?from=2026-10-12&to=2026-10-18") { with(coachJwt) }.andExpect {
            jsonPath("$.events.length()") { value(2) }
        }
        // Asking for the missing ones adds the Monday slot but keeps what is there.
        post("${base(team)}/generate", "").andExpect { jsonPath("$.created") { value(1) } }
    }

    @Test
    fun `adding, moving and cancelling a training renumbers the others`() {
        val first = createEvent("2026-10-06T17:00:00Z", "2026-10-06T18:00:00Z")
        val third = createEvent("2026-10-20T17:00:00Z", "2026-10-20T18:00:00Z")
        val second = createEvent("2026-10-13T17:00:00Z", "2026-10-13T18:00:00Z")
        listOf(first to 1, second to 2, third to 3).forEach { (id, n) ->
            mvc.get("${base(team)}?from=2026-10-01&to=2026-10-31") { with(coachJwt) }.andExpect {
                jsonPath("$.events[?(@.id=='$id')].utNumber") { value(n) }
            }
        }
        mvc.delete("${base(team)}/events/$first") { with(coachJwt) }.andExpect { status { isNoContent() } }
        mvc.get("${base(team)}?from=2026-10-01&to=2026-10-31") { with(coachJwt) }.andExpect {
            jsonPath("$.events[?(@.id=='$second')].utNumber") { value(1) }
            jsonPath("$.events[?(@.id=='$third')].utNumber") { value(2) }
        }
    }

    @Test
    fun `several trainings are deleted at once, and none when one is not the team's`() {
        val first = createEvent("2026-10-06T17:00:00Z", "2026-10-06T18:00:00Z")
        val second = createEvent("2026-10-13T17:00:00Z", "2026-10-13T18:00:00Z")
        val third = createEvent("2026-10-20T17:00:00Z", "2026-10-20T18:00:00Z")

        post("${base(team)}/events/delete", """{"ids":["$first","${java.util.UUID.randomUUID()}"]}""")
            .andExpect { status { isNotFound() } }
        post("${base(foreign)}/events/delete", """{"ids":["$first"]}""").andExpect { status { isForbidden() } }
        post("${base(team)}/events/delete", """{"ids":[]}""").andExpect { status { isBadRequest() } }
        mvc.get("${base(team)}?from=2026-10-01&to=2026-10-31") { with(coachJwt) }.andExpect {
            jsonPath("$.events.length()") { value(3) }
        }

        post("${base(team)}/events/delete", """{"ids":["$first","$second"]}""")
            .andExpect { status { isNoContent() } }
        mvc.get("${base(team)}?from=2026-10-01&to=2026-10-31") { with(coachJwt) }.andExpect {
            jsonPath("$.events.length()") { value(1) }
            jsonPath("$.events[?(@.id=='$third')].utNumber") { value(1) }
        }
    }

    @Test
    fun `a training outside the season's training period is refused`() {
        put("${base(team)}/settings", """{"trainingStart":"2026-09-01","trainingEnd":"2027-07-31"}""")
        post("${base(team)}/events", """{"type":"TRAINING","startsAt":"2026-08-25T17:00:00Z","endsAt":"2026-08-25T18:00:00Z"}""")
            .andExpect {
                status { isBadRequest() }
                jsonPath("$.detail") { value(containsString("01/09/2026 a 31/07/2027")) }
            }
        // Other events are not bound to the training period.
        post("${base(team)}/events", """{"type":"OTHER","startsAt":"2026-08-25T17:00:00Z","endsAt":"2026-08-25T18:00:00Z"}""")
            .andExpect { status { isCreated() } }
    }

    @Test
    fun `a training may not overlap another, when added or moved`() {
        val first = createEvent("2026-10-06T17:00:00Z", "2026-10-06T18:30:00Z")
        post("${base(team)}/events", """{"type":"TRAINING","startsAt":"2026-10-06T18:00:00Z","endsAt":"2026-10-06T19:00:00Z"}""")
            .andExpect {
                status { isBadRequest() }
                jsonPath("$.detail") { value(containsString("UT 1")) }
            }
        // Right after it is fine, and so is a game at the same time.
        val second = createEvent("2026-10-06T18:30:00Z", "2026-10-06T19:30:00Z")
        post(
            "${base(team)}/events",
            """{"type":"OTHER","title":"Análise","startsAt":"2026-10-06T17:00:00Z","endsAt":"2026-10-06T18:00:00Z"}""",
        ).andExpect { status { isCreated() } }

        put(
            "${base(team)}/events/$second",
            """{"type":"TRAINING","startsAt":"2026-10-06T17:30:00Z","endsAt":"2026-10-06T18:30:00Z","version":0}""",
        ).andExpect { status { isBadRequest() } }
        put(
            "${base(team)}/events/$second",
            """{"type":"TRAINING","startsAt":"2026-10-08T17:30:00Z","endsAt":"2026-10-08T18:30:00Z","version":0}""",
        ).andExpect { status { isOk() } }
        // Saving a UT at its own time never clashes with itself.
        put(
            "${base(team)}/events/$first",
            """{"type":"TRAINING","startsAt":"2026-10-06T17:00:00Z","endsAt":"2026-10-06T18:30:00Z","notes":"Pressão","version":0}""",
        ).andExpect { status { isOk() } }
    }

    @Test
    fun `an event repeats weekly at the same Lisbon time, across the clock change`() {
        put("${base(team)}/settings", """{}""")
        post(
            "${base(team)}/events",
            """{"type":"GAME_ANALYSIS","startsAt":"2026-10-05T18:55:00Z","endsAt":"2026-10-05T19:15:00Z","repeatWeeklyUntil":"2026-11-02"}""",
        ).andExpect {
            status { isCreated() }
            jsonPath("$.seriesId") { isNotEmpty() }
        }
        val events = series()
        assertEquals(5, events.size)
        assertEquals(1, events.map { it["seriesId"] }.toSet().size)
        // 19:55 in Lisbon each week: UTC+1 before 25 October, UTC after.
        assertEquals("2026-10-19T18:55:00Z", events[2]["startsAt"])
        assertEquals("2026-11-02T19:55:00Z", events[4]["startsAt"])
        assertEquals("2026-11-02T20:15:00Z", events[4]["endsAt"])
    }

    @Test
    fun `changing this and the following events of a series leaves the earlier ones alone`() {
        put("${base(team)}/settings", """{}""")
        post(
            "${base(team)}/events",
            """{"type":"MEETING_ATHLETES","startsAt":"2026-10-05T17:00:00Z","endsAt":"2026-10-05T18:00:00Z","repeatWeeklyUntil":"2026-10-26"}""",
        )
        val third = series()[2]
        // A day later and an hour later, in Lisbon.
        put(
            "${base(team)}/events/${third["id"]}",
            """{"type":"MEETING_ATHLETES","title":"Palestra","startsAt":"2026-10-20T18:00:00Z","endsAt":"2026-10-20T19:30:00Z","version":${third["version"]},"scope":"FOLLOWING"}""",
        ).andExpect { status { isOk() } }
        val events = series()
        assertEquals(listOf(null, null, "Palestra", "Palestra"), events.map { it["title"] })
        assertEquals("2026-10-12T17:00:00Z", events[1]["startsAt"])
        assertEquals("2026-10-20T18:00:00Z", events[2]["startsAt"])
        // After the clock change: still 19:00–20:30 in Lisbon, on the Tuesday.
        assertEquals("2026-10-27T19:00:00Z", events[3]["startsAt"])
        assertEquals("2026-10-27T20:30:00Z", events[3]["endsAt"])
    }

    @Test
    fun `changing the following events keeps each one's own details the change left alone`() {
        put("${base(team)}/settings", """{}""")
        post(
            "${base(team)}/events",
            """{"type":"MEETING_ATHLETES","title":"Reunião","location":"Sala 1","startsAt":"2026-10-05T17:00:00Z","endsAt":"2026-10-05T18:00:00Z","repeatWeeklyUntil":"2026-10-26"}""",
        )
        val third = series()[2]
        put(
            "${base(team)}/events/${third["id"]}",
            """{"type":"MEETING_ATHLETES","title":"Reunião","location":"Pavilhão","notes":"Levar coletes","startsAt":"2026-10-19T17:00:00Z","endsAt":"2026-10-19T18:00:00Z","version":${third["version"]}}""",
        ).andExpect { status { isOk() } }
        val first = series()[0]
        // A new time and title from the first week; the third week's own place and notes stay.
        put(
            "${base(team)}/events/${first["id"]}",
            """{"type":"MEETING_ATHLETES","title":"Palestra","location":"Sala 1","startsAt":"2026-10-05T18:00:00Z","endsAt":"2026-10-05T19:00:00Z","version":${first["version"]},"scope":"FOLLOWING"}""",
        ).andExpect { status { isOk() } }
        val events = series()
        assertEquals(listOf("Palestra", "Palestra", "Palestra", "Palestra"), events.map { it["title"] })
        assertEquals(listOf("Sala 1", "Sala 1", "Pavilhão", "Sala 1"), events.map { it["location"] })
        assertEquals(listOf(null, null, "Levar coletes", null), events.map { it["notes"] })
        assertEquals("2026-10-19T18:00:00Z", events[2]["startsAt"])
    }

    @Test
    fun `deleting this and the following events of a series keeps the earlier ones`() {
        put("${base(team)}/settings", """{}""")
        post(
            "${base(team)}/events",
            """{"type":"TRAINING","startsAt":"2026-10-05T17:00:00Z","endsAt":"2026-10-05T18:00:00Z","repeatWeeklyUntil":"2026-10-26"}""",
        ).andExpect { status { isCreated() } }
        val events = series()
        mvc.delete("${base(team)}/events/${events[1]["id"]}?scope=FOLLOWING") { with(coachJwt) }
            .andExpect { status { isNoContent() } }
        assertEquals(listOf(events[0]["id"]), series().map { it["id"] })
        // Without a scope only the one picked goes.
        post(
            "${base(team)}/events",
            """{"type":"OTHER","startsAt":"2026-11-02T17:00:00Z","endsAt":"2026-11-02T18:00:00Z","repeatWeeklyUntil":"2026-11-16"}""",
        )
        mvc.delete("${base(team)}/events/${series()[1]["id"]}") { with(coachJwt) }.andExpect { status { isNoContent() } }
        assertEquals(3, series().size)
    }

    @Test
    fun `a repeat must end between the event's day and a year later`() {
        put("${base(team)}/settings", """{}""")
        listOf("2026-10-04", "2027-12-01").forEach { until ->
            post(
                "${base(team)}/events",
                """{"type":"OTHER","startsAt":"2026-10-05T17:00:00Z","endsAt":"2026-10-05T18:00:00Z","repeatWeeklyUntil":"$until"}""",
            ).andExpect { status { isBadRequest() } }
        }
    }

    @Test
    fun `other events have no UT number`() {
        put("${base(team)}/settings", """{}""")
        post(
            "${base(team)}/events",
            """{"type":"MEETING_PARENTS","title":"Reunião de pais","startsAt":"2026-10-10T17:00:00Z","endsAt":"2026-10-10T18:00:00Z"}""",
        ).andExpect {
            status { isCreated() }
            jsonPath("$.utNumber") { doesNotExist() }
            jsonPath("$.title") { value("Reunião de pais") }
        }
    }

    @Test
    fun `trainings of a sport without planning carry no UT number`() {
        val me = coachRepository.findAll().first { it.cognitoSub == "team-calendar-sub" }
        val chess = teamOf("Xadrez Iniciação", me, sport = "Xadrez")
        put("${base(chess)}/settings", """{"trainingStart":"2026-12-14","trainingEnd":"2026-12-20"}""")
        post("${base(chess)}/generate", "").andExpect { status { isOk() } }

        mvc.get("${base(chess)}?from=2026-12-01&to=2026-12-31") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.events.length()") { value(2) }
            jsonPath("$.events[0].utNumber") { doesNotExist() }
        }
    }

    @Test
    fun `an event must end after it starts and needs a type and times`() {
        post("${base(team)}/events", """{"type":"OTHER","startsAt":"2026-10-10T18:00:00Z","endsAt":"2026-10-10T17:00:00Z"}""")
            .andExpect { status { isBadRequest() } }
        post("${base(team)}/events", """{"startsAt":"2026-10-10T17:00:00Z","endsAt":"2026-10-10T18:00:00Z"}""")
            .andExpect { status { isBadRequest() } }
    }

    @Test
    fun `saving an event from a stale version is refused naming who changed it`() {
        val id = createEvent("2026-10-06T17:00:00Z", "2026-10-06T18:00:00Z")
        val body = { version: Int ->
            """{"type":"TRAINING","title":"x","startsAt":"2026-10-06T17:00:00Z","endsAt":"2026-10-06T18:30:00Z","version":$version}"""
        }
        put("${base(team)}/events/$id", body(0)).andExpect {
            status { isOk() }
            jsonPath("$.version") { value(1) }
        }
        put("${base(team)}/events/$id", body(0)).andExpect {
            status { isConflict() }
            jsonPath("$.detail") { value(containsString("Cal Me")) }
        }
    }

    @Test
    fun `period notes are saved, replaced and removed when emptied`() {
        val note = { text: String -> """{"kind":"MONTH","key":"2026-10","note":"$text"}""" }
        put("${base(team)}/notes", note("Finalização")).andExpect { status { isNoContent() } }
        put("${base(team)}/notes", note("Passe")).andExpect { status { isNoContent() } }
        mvc.get("${base(team)}?from=2026-10-01&to=2026-10-31") { with(coachJwt) }.andExpect {
            jsonPath("$.notes.length()") { value(1) }
            jsonPath("$.notes[0].note") { value("Passe") }
        }
        put("${base(team)}/notes", note("")).andExpect { status { isNoContent() } }
        mvc.get("${base(team)}?from=2026-10-01&to=2026-10-31") { with(coachJwt) }.andExpect {
            jsonPath("$.notes.length()") { value(0) }
        }
        put("${base(team)}/notes", """{"kind":"MONTH","key":"2026-W42","note":"x"}""")
            .andExpect { status { isBadRequest() } }
    }

    @Test
    fun `another coach's calendar of the same sport is read, never changed`() {
        mvc.get("${base(foreign)}?from=2026-10-01&to=2026-10-31") { with(coachJwt) }
            .andExpect { status { isOk() } }
        post("${base(foreign)}/generate", "").andExpect { status { isForbidden() } }
    }

    @Test
    fun `an unreasonable range is refused`() {
        mvc.get("${base(team)}?from=2020-01-01&to=2030-01-01") { with(coachJwt) }
            .andExpect { status { isBadRequest() } }
    }

    /** The team's events from October 2026 on, by start. */
    private fun series(): List<Map<String, Any?>> {
        val body = mvc.get("${base(team)}?from=2026-10-01&to=2027-01-31") { with(coachJwt) }
            .andReturn().response.contentAsString
        return com.jayway.jsonpath.JsonPath.read(body, "$.events")
    }

    private fun base(of: Team) = "/api/v1/admin/coaches/my-teams/${of.id}/calendar"

    private fun put(path: String, body: String): ResultActionsDsl = mvc.put(path) {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    private fun post(path: String, body: String): ResultActionsDsl = mvc.post(path) {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    private fun createEvent(start: String, end: String): String {
        val response = post("${base(team)}/events", """{"type":"TRAINING","startsAt":"$start","endsAt":"$end"}""")
            .andReturn().response.contentAsString
        return Regex("\"id\":\"([^\"]+)\"").find(response)!!.groupValues[1]
    }

    private fun teamOf(name: String, vararg staff: Coach, sport: String = "Futsal"): Team {
        val activity = activityRepository.save(
            Activity(
                sport = sport,
                level = name.uppercase(),
                season = "2026/2027",
                price = BigDecimal("30.00"),
                location = "Pavilhão",
                program = "Regular",
            ).apply {
                schedule = listOf(
                    ScheduleSlot(Weekday.TUESDAY, "18:00", "19:30"),
                    ScheduleSlot(Weekday.THURSDAY, "18:00", "19:30"),
                )
            },
        )
        val newTeam = Team(name = name, activity = activity)
        newTeam.coaches.addAll(staff)
        return teamRepository.saveAndFlush(newTeam)
    }
}
