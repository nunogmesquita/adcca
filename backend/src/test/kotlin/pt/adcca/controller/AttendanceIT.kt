package pt.adcca.controller

import java.math.BigDecimal
import java.time.LocalDate
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.put
import org.springframework.test.web.servlet.setup.DefaultMockMvcBuilder
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.web.context.WebApplicationContext
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.AthleteInjury
import pt.adcca.model.Coach
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteInjuryRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository
import java.time.Instant

/** Attendance of a training session over HTTP, as a coach of the team. */
class AttendanceIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var eventRepository: TeamEventRepository
    @Autowired private lateinit var injuryRepository: AthleteInjuryRepository

    private lateinit var mvc: MockMvc
    private lateinit var team: Team
    private lateinit var foreign: Team
    private lateinit var ana: Athlete
    private lateinit var rui: Athlete
    private lateinit var visitor: Athlete
    private lateinit var training: TeamEvent
    private lateinit var game: TeamEvent

    private val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))
    private val adminJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_ADMIN"))

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        seasonRepository.saveAndFlush(Season(name = SEASON).apply { isActive = true })
        val me = coachRepository.save(Coach(name = "Att Me").apply { cognitoSub = "attendance-sub" })
        val activity = activityRepository.save(activity("INICIADOS"))
        ana = enrol("Ana", activity)
        rui = enrol("Rui", activity)
        visitor = enrol("Visitante", activityRepository.save(activity("INFANTIS")))
        team = teamOf("Iniciados A", activity, me, ana, rui)
        foreign = teamOf("Juvenis", activityRepository.save(activity("JUVENIS")), coachRepository.save(Coach(name = "Att Other")))
        training = event(team, TeamEventType.TRAINING, "2026-10-13T17:00:00Z", "2026-10-13T18:30:00Z")
        game = event(team, TeamEventType.GAME, "2026-10-17T09:00:00Z", "2026-10-17T10:30:00Z")
    }

    @Test
    fun `an unsaved sheet suggests present for everyone in the squad, in shirt order`() {
        mvc.get(sheet(training)) { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.durationMinutes") { value(90) }
            jsonPath("$.utNumber") { value(1) }
            jsonPath("$.startsAt") { value("2026-10-13T17:00:00Z") }
            jsonPath("$.recorded") { value(false) }
            jsonPath("$.rows.length()") { value(2) }
            jsonPath("$.rows[0].name") { value("Ana") }
            jsonPath("$.rows[0].status") { value("PRESENT") }
            jsonPath("$.rows[0].saved") { value(false) }
        }
    }

    @Test
    fun `an athlete with an open injury is suggested as injured`() {
        injuryRepository.saveAndFlush(AthleteInjury(athleteId = rui.id!!, startedOn = LocalDate.now()))
        mvc.get(sheet(training)) { with(coachJwt) }.andExpect {
            jsonPath("$.rows[?(@.name=='Rui')].status") { value("INJURED") }
            jsonPath("$.rows[?(@.name=='Rui')].injured") { value(true) }
        }
    }

    @Test
    fun `saving records statuses, effort and the load, and the sheet reads back`() {
        save(
            training,
            """{"rows":[
              {"athleteId":"${ana.id}","status":"PRESENT","rpe":6,"note":"Bem"},
              {"athleteId":"${rui.id}","status":"ABSENT","rpe":9}
            ]}""",
        ).andExpect {
            status { isOk() }
            jsonPath("$.recorded") { value(true) }
            jsonPath("$.rows[?(@.name=='Ana')].loadAu") { value(540) }
            jsonPath("$.rows[?(@.name=='Ana')].note") { value("Bem") }
            // Effort means nothing for someone who did not train.
            jsonPath("$.rows[?(@.name=='Rui')].rpe") { value(org.hamcrest.Matchers.contains(org.hamcrest.Matchers.nullValue())) }
            jsonPath("$.rows[?(@.name=='Rui')].saved") { value(true) }
        }
    }

    @Test
    fun `the reason decides whether an absence is justified`() {
        save(
            training,
            """{"rows":[
              {"athleteId":"${ana.id}","status":"ABSENT","absenceReason":"ILLNESS"},
              {"athleteId":"${rui.id}","status":"EXCUSED","absenceReason":"NO_NOTICE"},
              {"trialName":"Eva","status":"PRESENT","absenceReason":"SCHOOL"}
            ]}""",
        ).andExpect {
            status { isOk() }
            jsonPath("$.rows[?(@.name=='Ana')].status") { value("EXCUSED") }
            jsonPath("$.rows[?(@.name=='Ana')].absenceReason") { value("ILLNESS") }
            jsonPath("$.rows[?(@.name=='Rui')].status") { value("ABSENT") }
            // She came, so there is nothing to explain.
            jsonPath("$.rows[?(@.name=='Eva')].status") { value("PRESENT") }
            jsonPath("$.rows[?(@.name=='Eva')].absenceReason") { value(org.hamcrest.Matchers.contains(org.hamcrest.Matchers.nullValue())) }
        }
    }

    @Test
    fun `the calendar says how many came to each recorded training`() {
        save(
            training,
            """{"rows":[{"athleteId":"${ana.id}","status":"LATE"},{"athleteId":"${rui.id}","status":"ABSENT"}]}""",
        ).andExpect { status { isOk() } }
        val open = event(team, TeamEventType.TRAINING, "2026-10-15T17:00:00Z", "2026-10-15T18:30:00Z")
        mvc.get("/api/v1/admin/coaches/my-teams/${team.id}/calendar?from=2026-10-01&to=2026-10-31") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.events[?(@.id=='${training.id}')].attendance.present") { value(1) }
            jsonPath("$.events[?(@.id=='${training.id}')].attendance.total") { value(2) }
            jsonPath("$.events[?(@.id=='${open.id}')].attendance.total") { isEmpty() }
        }
    }

    @Test
    fun `the simple sheet of the other sports opens on the day of the training`() {
        val me = coachRepository.findAll().first { it.cognitoSub == "attendance-sub" }
        val dance = activityRepository.save(activity("Turma A", sport = "Dança Criativa"))
        val eva = enrol("Eva", dance)
        val class1 = teamOf("Turma A", dance, me, eva)
        val sheetOf = { event: TeamEvent -> "/api/v1/admin/coaches/my-teams/${class1.id}/calendar/events/${event.id}/attendance" }
        val put = { event: TeamEvent ->
            mvc.put(sheetOf(event)) {
                with(coachJwt)
                contentType = MediaType.APPLICATION_JSON
                content = """{"rows":[{"athleteId":"${eva.id}","status":"PRESENT"}]}"""
            }
        }
        val now = java.time.Instant.now()
        put(event(class1, TeamEventType.TRAINING, now.toString(), now.plusSeconds(3600).toString()))
            .andExpect { status { isOk() } }
        val later = now.plus(java.time.Duration.ofDays(2))
        put(event(class1, TeamEventType.TRAINING, later.toString(), later.plusSeconds(3600).toString()))
            .andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a guest from another team and a trial child can be added by name`() {
        save(
            training,
            """{"rows":[
              {"athleteId":"${ana.id}","status":"PRESENT"},
              {"athleteId":"${visitor.id}","status":"PRESENT","guest":true},
              {"trialName":"Miguel (experiência)","status":"PRESENT"}
            ]}""",
        ).andExpect {
            status { isOk() }
            jsonPath("$.rows[?(@.guest==true)].name") { value("Visitante") }
            jsonPath("$.rows[?(@.trial==true)].name") { value("Miguel (experiência)") }
        }
        mvc.get(sheet(training)) { with(coachJwt) }.andExpect { jsonPath("$.rows.length()") { value(4) } }
    }

    @Test
    fun `an athlete outside the squad needs to be a guest`() {
        save(training, """{"rows":[{"athleteId":"${visitor.id}","status":"PRESENT"}]}""")
            .andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a row is an athlete or a trial name, with a status`() {
        save(training, """{"rows":[{"status":"PRESENT"}]}""").andExpect { status { isBadRequest() } }
        save(training, """{"rows":[{"athleteId":"${ana.id}","trialName":"x","status":"PRESENT"}]}""")
            .andExpect { status { isBadRequest() } }
        save(training, """{"rows":[{"athleteId":"${ana.id}"}]}""").andExpect { status { isBadRequest() } }
    }

    @Test
    fun `duplicates and an effort above ten are refused`() {
        save(
            training,
            """{"rows":[{"athleteId":"${ana.id}","status":"PRESENT"},{"athleteId":"${ana.id}","status":"LATE"}]}""",
        ).andExpect { status { isBadRequest() } }
        save(training, """{"rows":[{"athleteId":"${ana.id}","status":"PRESENT","rpe":11}]}""")
            .andExpect { status { isBadRequest() } }
    }

    @Test
    fun `wellness is kept only when the training asks it, and needs all four answers`() {
        val body = """{"rows":[{"athleteId":"${ana.id}","status":"PRESENT",
            "wellness":{"sleep":6,"fatigue":3,"stress":2,"soreness":4}}]}"""
        save(training, body).andExpect {
            status { isOk() }
            jsonPath("$.wellnessEnabled") { value(false) }
            jsonPath("$.rows[?(@.name=='Ana')].wellness") { value(org.hamcrest.Matchers.contains(org.hamcrest.Matchers.nullValue())) }
        }
        mvc.put("${sheet(training)}/wellness") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"enabled":true}"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.wellnessEnabled") { value(true) }
        }
        mvc.get(sheet(event(team, TeamEventType.TRAINING, "2026-10-15T17:00:00Z", "2026-10-15T18:30:00Z"))) { with(coachJwt) }.andExpect { jsonPath("$.wellnessEnabled") { value(false) } }
        save(training, body).andExpect {
            jsonPath("$.wellnessEnabled") { value(true) }
            jsonPath("$.rows[?(@.name=='Ana')].wellness.sleep") { value(6) }
        }
        save(
            training,
            """{"rows":[{"athleteId":"${ana.id}","status":"PRESENT","wellness":{"sleep":9,"fatigue":3,"stress":2,"soreness":4}}]}""",
        ).andExpect { status { isBadRequest() } }
    }

    @Test
    fun `only trainings have attendance`() {
        mvc.get(sheet(game)) { with(coachJwt) }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `another coach's session of the same sport is read, never recorded`() {
        val theirs = event(foreign, TeamEventType.TRAINING, "2026-10-14T17:00:00Z", "2026-10-14T18:00:00Z")
        val theirSheet = "/api/v1/admin/coaches/my-teams/${foreign.id}/calendar/events/${theirs.id}/attendance"
        mvc.get(theirSheet) { with(coachJwt) }.andExpect { status { isOk() } }
        mvc.put(theirSheet) {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"rows":[]}"""
        }.andExpect { status { isForbidden() } }
        mvc.get("/api/v1/admin/coaches/my-teams/${foreign.id}/calendar/events/${training.id}/attendance") { with(coachJwt) }
            .andExpect { status { isNotFound() } }
        mvc.get("/api/v1/admin/coaches/my-teams/${team.id}/calendar/events/${event(foreign, TeamEventType.TRAINING, "2026-10-13T17:00:00Z", "2026-10-13T18:00:00Z").id}/attendance") {
            with(coachJwt)
        }.andExpect { status { isNotFound() } }
    }

    @Test
    fun `guest candidates are club athletes of the sport who are not in the squad`() {
        mvc.get("/api/v1/admin/coaches/my-teams/${team.id}/attendance/guest-candidates?q=visit") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].name") { value("Visitante") }
            jsonPath("$[0].birthYear") { value(2013) }
        }
        mvc.get("/api/v1/admin/coaches/my-teams/${team.id}/attendance/guest-candidates?q=ana") { with(coachJwt) }
            .andExpect { jsonPath("$.length()") { value(0) } }
    }

    @Test
    fun `the summary counts attendance over recorded sessions`() {
        val second = event(team, TeamEventType.TRAINING, "2026-10-15T17:00:00Z", "2026-10-15T18:30:00Z")
        save(training, """{"rows":[{"athleteId":"${ana.id}","status":"PRESENT"},{"athleteId":"${rui.id}","status":"ABSENT"}]}""")
        save(second, """{"rows":[{"athleteId":"${ana.id}","status":"LATE"},{"athleteId":"${rui.id}","status":"PRESENT"}]}""")
        event(team, TeamEventType.TRAINING, "2026-10-20T17:00:00Z", "2026-10-20T18:30:00Z") // not recorded

        mvc.get("/api/v1/admin/coaches/my-teams/${team.id}/attendance/summary") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$[?(@.athleteId=='${ana.id}')].percent") { value(100) }
            jsonPath("$[?(@.athleteId=='${rui.id}')].percent") { value(50) }
            jsonPath("$[?(@.athleteId=='${rui.id}')].sessions") { value(2) }
        }
    }

    @Test
    fun `a late athlete's load counts the minutes they trained`() {
        save(
            training,
            """{"rows":[{"athleteId":"${ana.id}","status":"LATE","rpe":6,"minutes":30},
              {"athleteId":"${rui.id}","status":"PRESENT","rpe":6,"minutes":30}]}""",
        ).andExpect {
            status { isOk() }
            jsonPath("$.rows[?(@.name=='Ana')].minutes") { value(30) }
            jsonPath("$.rows[?(@.name=='Ana')].loadAu") { value(180) }
            // Only a late arrival changes the minutes.
            jsonPath("$.rows[?(@.name=='Rui')].minutes") { value(org.hamcrest.Matchers.contains(org.hamcrest.Matchers.nullValue())) }
        }
        save(training, """{"rows":[{"athleteId":"${ana.id}","status":"LATE","minutes":9999}]}""")
            .andExpect { status { isBadRequest() } }
    }

    @Test
    fun `the admin sees every team's trainings between two days, and who came`() {
        save(training, """{"rows":[{"athleteId":"${ana.id}","status":"PRESENT"},{"athleteId":"${rui.id}","status":"ABSENT"}]}""")
        event(foreign, TeamEventType.TRAINING, "2026-10-14T17:00:00Z", "2026-10-14T18:00:00Z")
        event(foreign, TeamEventType.TRAINING, "2026-10-20T17:00:00Z", "2026-10-20T18:00:00Z")
        // At the same hour, the teams follow by name.
        event(foreign, TeamEventType.TRAINING, "2026-10-13T17:00:00Z", "2026-10-13T18:00:00Z")

        mvc.get("$ADMIN/trainings?from=2026-10-12&to=2026-10-18") { with(adminJwt) }.andExpect {
            status { isOk() }
            jsonPath("$[*].teamName") { value(org.hamcrest.Matchers.contains("Iniciados A", "Juvenis", "Juvenis")) }
            jsonPath("$[0].sport") { value("Futsal") }
            jsonPath("$[0].attendance.present") { value(1) }
            jsonPath("$[0].attendance.total") { value(2) }
            jsonPath("$[1].attendance") { value(null as Any?) }
        }
        mvc.get("$ADMIN/trainings?from=2026-10-12&to=2027-10-18") { with(adminJwt) }
            .andExpect { status { isBadRequest() } }
    }

    @Test
    fun `the trainings nobody marked come latest first, without future ones or teams with no athletes`() {
        val now = Instant.now()
        val day = java.time.Duration.ofDays(1)
        eventRepository.delete(training)
        val old = event(team, TeamEventType.TRAINING, now.minus(day.multipliedBy(9)))
        val recent = event(team, TeamEventType.TRAINING, now.minus(day.multipliedBy(2)))
        val marked = event(team, TeamEventType.TRAINING, now.minus(day.multipliedBy(4)))
        save(marked, """{"rows":[{"athleteId":"${ana.id}","status":"PRESENT"}]}""")
        event(team, TeamEventType.TRAINING, now.plus(day.multipliedBy(2)))
        event(foreign, TeamEventType.TRAINING, now.minus(day)) // nobody in the squad to mark

        mvc.get("$ADMIN/trainings/missing") { with(adminJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(2) }
            jsonPath("$[0].eventId") { value(recent.id.toString()) }
            jsonPath("$[1].eventId") { value(old.id.toString()) }
        }
    }

    @Test
    fun `the admin corrects a sheet and keeps what the coach wrote on it`() {
        val past = event(team, TeamEventType.TRAINING, Instant.now().minus(java.time.Duration.ofDays(1)))
        save(past, """{"rows":[{"athleteId":"${ana.id}","status":"LATE","rpe":6,"minutes":30},{"athleteId":"${rui.id}","status":"PRESENT"}]}""")

        mvc.get(adminSheet(past)) { with(adminJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.rows[?(@.name=='Ana')].minutes") { value(30) }
        }
        adminSave(past, """{"rows":[{"athleteId":"${ana.id}","status":"LATE","rpe":6,"minutes":30},{"athleteId":"${rui.id}","status":"ABSENT","absenceReason":"SCHOOL"}]}""")
            .andExpect { status { isOk() } }
        mvc.get(sheet(past)) { with(coachJwt) }.andExpect {
            jsonPath("$.rows[?(@.name=='Ana')].rpe") { value(6) }
            jsonPath("$.rows[?(@.name=='Rui')].status") { value("EXCUSED") }
        }
    }

    @Test
    fun `not even the admin marks a training before its day`() {
        val later = event(team, TeamEventType.TRAINING, Instant.now().plus(java.time.Duration.ofDays(2)))
        adminSave(later, """{"rows":[{"athleteId":"${ana.id}","status":"PRESENT"}]}""")
            .andExpect { status { isBadRequest() } }
    }

    @Test
    fun `the admin opens one training and finds who may join it, on the right team only`() {
        mvc.get("$ADMIN/teams/${team.id}/trainings/${training.id}") { with(adminJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.teamName") { value("Iniciados A") }
        }
        mvc.get("$ADMIN/teams/${foreign.id}/trainings/${training.id}") { with(adminJwt) }
            .andExpect { status { isNotFound() } }
        mvc.get("$ADMIN/teams/${team.id}/trainings/${game.id}") { with(adminJwt) }.andExpect { status { isNotFound() } }
        mvc.get("$ADMIN/teams/${team.id}/guest-candidates?q=visit") { with(adminJwt) }
            .andExpect { jsonPath("$[0].name") { value("Visitante") } }
    }

    @Test
    fun `a coach cannot use the admin's attendance pages`() {
        mvc.get("$ADMIN/trainings/missing") { with(coachJwt) }.andExpect { status { isForbidden() } }
        mvc.get(adminSheet(training)) { with(coachJwt) }.andExpect { status { isForbidden() } }
        mvc.put(adminSheet(training)) {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"rows":[]}"""
        }.andExpect { status { isForbidden() } }
    }

    private fun adminSheet(of: TeamEvent) = "$ADMIN/teams/${team.id}/trainings/${of.id}/sheet"

    private fun adminSave(of: TeamEvent, body: String): ResultActionsDsl = mvc.put(adminSheet(of)) {
        with(adminJwt)
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    private fun event(of: Team, type: TeamEventType, start: Instant): TeamEvent =
        event(of, type, start.toString(), start.plusSeconds(5400).toString())

    private fun sheet(of: TeamEvent) = "/api/v1/admin/coaches/my-teams/${team.id}/calendar/events/${of.id}/attendance"

    private fun save(of: TeamEvent, body: String): ResultActionsDsl = mvc.put(sheet(of)) {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    private fun event(of: Team, type: TeamEventType, start: String, end: String): TeamEvent =
        eventRepository.saveAndFlush(TeamEvent(of.id!!, type, null, Instant.parse(start), Instant.parse(end)))

    private fun activity(level: String, sport: String = "Futsal") = Activity(
        sport = sport,
        level = level,
        season = SEASON,
        price = BigDecimal("30.00"),
        location = "Pavilhão",
        program = "Regular",
    )

    private fun teamOf(name: String, activity: Activity, staff: Coach, vararg athletes: Athlete): Team {
        val newTeam = Team(name = name, activity = activity)
        newTeam.coaches.add(staff)
        teamRepository.saveAndFlush(newTeam)
        athletes.forEach { newTeam.teamAthletes.add(TeamAthlete(TeamAthleteId(newTeam.id!!, it.id!!), newTeam, it)) }
        newTeam.teamAthletes.forEachIndexed { i, ta -> ta.jerseyNumber = i + 1 }
        return teamRepository.saveAndFlush(newTeam)
    }

    private fun enrol(name: String, activity: Activity): Athlete {
        val parent = parentRepository.save(
            Parent(name = "$name Parent", email = "att-${System.nanoTime()}@test.com", relation = ParentRelation.MAE, nif = "999999990"),
        )
        val athlete = athleteRepository.save(
            Athlete(name = name, birthDate = LocalDate.of(2013, 3, 1), gender = Gender.M, parent = parent),
        )
        val submission = EnrollmentSubmission(athlete = athlete, parent = parent, season = SEASON, consentCancel = true, consentData = true)
        submission.enrollments.add(Enrollment(submission = submission, athlete = athlete, activity = activity, status = EnrollmentStatus.ACTIVE))
        submissionRepository.save(submission)
        return athlete
    }

    private companion object {
        const val SEASON = "2026/2027"
        const val ADMIN = "/api/v1/admin/attendance"
    }
}
