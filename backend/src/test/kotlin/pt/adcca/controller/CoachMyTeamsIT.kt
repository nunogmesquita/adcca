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
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.put
import org.springframework.test.web.servlet.setup.DefaultMockMvcBuilder
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.web.context.WebApplicationContext
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Coach
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamRepository

/** The coach panel's own routes, over HTTP, as a coach with a team of two athletes (one cancelled). */
class CoachMyTeamsIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext

    @Autowired private lateinit var seasonRepository: SeasonRepository

    @Autowired private lateinit var coachRepository: CoachRepository

    @Autowired private lateinit var activityRepository: ActivityRepository

    @Autowired private lateinit var parentRepository: ParentRepository

    @Autowired private lateinit var athleteRepository: AthleteRepository

    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository

    @Autowired private lateinit var teamRepository: TeamRepository

    private lateinit var mvc: MockMvc
    private lateinit var team: Team
    private lateinit var enrolled: Athlete
    private lateinit var otherCoachTeam: Team

    // With Cognito off in tests the coach is the first one with a cognito sub.
    private val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        seasonRepository.saveAndFlush(Season(name = SEASON).apply { isActive = true })
        val coach = coachRepository.save(Coach(name = "My Teams Coach").apply { cognitoSub = "my-teams-coach-sub" })
        val other = coachRepository.save(Coach(name = "Other Coach"))
        val activity = activityRepository.save(activity("INICIADOS"))
        enrolled = enrol("Enrolled", activity, EnrollmentStatus.ACTIVE)
        val cancelled = enrol("Cancelled", activity, EnrollmentStatus.CANCELLED)
        team = teamOf("Iniciados A", activity, coach, enrolled, cancelled)
        otherCoachTeam = teamOf("Iniciados B", activityRepository.save(activity("JUVENIS")), other)
    }

    @Test
    fun `my teams lists the coach's teams with the count of enrolled athletes only`() {
        mvc.get("/api/v1/admin/coaches/my-teams") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].name") { value("Iniciados A") }
            jsonPath("$[0].athleteCount") { value(1) }
            jsonPath("$[0].athleteIds.length()") { value(1) }
            jsonPath("$[0].athleteIds[0]") { value(enrolled.id.toString()) }
        }
    }

    @Test
    fun `squad shows only enrolled athletes`() {
        mvc.get("/api/v1/admin/coaches/my-teams/${team.id}/squad") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].name") { value("Enrolled") }
        }
    }

    @Test
    fun `another coach's team is refused`() {
        mvc.get("/api/v1/admin/coaches/my-teams/${otherCoachTeam.id}/squad") { with(coachJwt) }
            .andExpect { status { isForbidden() } }
        mvc.put("/api/v1/admin/coaches/my-teams/${otherCoachTeam.id}/competition") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"competitionName":"Liga","serie":1,"position":1,"points":0,"gamesPlayed":3,"wins":0,"draws":0,"losses":1,"goalsFor":8,"goalsAgainst":5,"nextOpponents":["Sporting"]}"""
        }.andExpect { status { isForbidden() } }
    }

    @Test
    fun `a team lists the tactics it plays`() {
        mvc.put("/api/v1/admin/coaches/my-teams/${team.id}/tactics") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"tactics":[" GR+3x1 ","GR+2x2"]}"""
        }.andExpect { jsonPath("$.tactics[1]") { value("GR+2x2") } }
        mvc.put("/api/v1/admin/coaches/my-teams/${team.id}/tactics") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"tactics":[]}"""
        }.andExpect { status { isBadRequest() } }
    }

    private fun putNivel(of: Team, body: String) = mvc.put("/api/v1/admin/coaches/my-teams/${of.id}/nivel") {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    @Test
    fun `a team starts at its escalão's level, and the coach can change it or go back`() {
        mvc.get("/api/v1/admin/teams/${team.id}") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.nivel") { value("INTERMEDIARIO") }
            jsonPath("$.ageRules.ageBand") { value("U15") }
            jsonPath("$.ageRules.positions") { value(true) }
        }
        putNivel(team, """{"nivel":"ELEMENTAR"}""").andExpect { jsonPath("$.nivel") { value("ELEMENTAR") } }
        mvc.get("/api/v1/admin/teams/${team.id}") { with(coachJwt) }
            .andExpect { jsonPath("$.nivel") { value("ELEMENTAR") } }
        putNivel(team, "{}").andExpect { jsonPath("$.nivel") { value("INTERMEDIARIO") } }
    }

    @Test
    fun `the youngest teams and other coaches' teams take no level`() {
        val petizes = teamOf("Petizes", activityRepository.save(activity("Petizes")), team.coaches.first())
        putNivel(petizes, """{"nivel":"BASICO"}""").andExpect { status { isBadRequest() } }
        putNivel(otherCoachTeam, """{"nivel":"BASICO"}""").andExpect { status { isForbidden() } }
    }

    @Test
    fun `competition is saved, read and deleted on the team's own season`() {
        val path = "/api/v1/admin/coaches/my-teams/${team.id}/competition"
        mvc.put(path) {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"competitionName":"Liga","serie":1,"position":1,"points":6,"gamesPlayed":3,"wins":2,"draws":0,"losses":1,"goalsFor":8,"goalsAgainst":5,"nextOpponents":["Sporting"]}"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.season") { value(SEASON) }
            jsonPath("$.points") { value(6) }
        }
        mvc.get(path) { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.competitionName") { value("Liga") }
        }
        mvc.delete(path) { with(coachJwt) }.andExpect { status { isNoContent() } }
        mvc.get(path) { with(coachJwt) }.andExpect { status { isOk() } }
    }

    @Test
    fun `the competition details are set apart from the standings, with the federation link`() {
        val base = "/api/v1/admin/coaches/my-teams/${team.id}/competition"
        mvc.put(base) {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"competitionName":"Liga","serie":1,"position":1,"points":6,"gamesPlayed":3,"wins":2,"draws":0,"losses":1,"goalsFor":8,"goalsAgainst":5,"nextOpponents":[]}"""
        }.andExpect { status { isOk() } }

        mvc.put("$base/details") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"competitionName":"Campeonato Distrital","serie":2,"resultsUrl":"https://resultados.fpf.pt/x"}"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.competitionName") { value("Campeonato Distrital") }
            jsonPath("$.serie") { value(2) }
            jsonPath("$.resultsUrl") { value("https://resultados.fpf.pt/x") }
            jsonPath("$.points") { value(6) }
        }

        mvc.put("$base/details") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"competitionName":"Liga","resultsUrl":"javascript:alert(1)"}"""
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `competition rejects negative numbers`() {
        mvc.put("/api/v1/admin/coaches/my-teams/${team.id}/competition") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"competitionName":"Liga","serie":1,"position":1,"points":-3,"gamesPlayed":3,"wins":0,"draws":0,"losses":1,"goalsFor":8,"goalsAgainst":5,"nextOpponents":["Sporting"]}"""
        }.andExpect { status { isBadRequest() } }
    }

    private fun activity(level: String) = Activity(
        sport = "Futsal",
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
        athletes.forEach {
            newTeam.teamAthletes.add(TeamAthlete(TeamAthleteId(newTeam.id!!, it.id!!), newTeam, it))
        }
        return teamRepository.saveAndFlush(newTeam)
    }

    private fun enrol(name: String, activity: Activity, status: EnrollmentStatus): Athlete {
        val parent = parentRepository.save(
            Parent(
                name = "$name Parent",
                email = "myteams-${System.nanoTime()}@test.com",
                relation = ParentRelation.MAE,
                nif = "999999990",
                address = "Rua A",
            ),
        )
        val athlete = athleteRepository.save(
            Athlete(
                name = name,
                birthDate = LocalDate.of(2013, 3, 1),
                gender = Gender.M,
                parent = parent,
            ),
        )
        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = SEASON,
            consentCancel = true,
            consentData = true,
        )
        submission.enrollments.add(
            Enrollment(submission = submission, athlete = athlete, activity = activity, status = status),
        )
        submissionRepository.save(submission)
        return athlete
    }

    private companion object {
        const val SEASON = "2026/2027"
    }
}
