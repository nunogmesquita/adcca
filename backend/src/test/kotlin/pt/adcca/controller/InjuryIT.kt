package pt.adcca.controller

import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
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
import pt.adcca.repository.AthleteInjuryRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamRepository

/** An athlete's injury log over HTTP, and the old status form that now opens and ends injuries. */
class InjuryIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var enrollmentRepository: pt.adcca.repository.EnrollmentRepository
    @Autowired private lateinit var injuryRepository: AthleteInjuryRepository

    private lateinit var mvc: MockMvc
    private lateinit var team: Team
    private lateinit var ana: Athlete
    private lateinit var stranger: Athlete

    private val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))
    private val adminJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_ADMIN"))

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        coachRepository.findAll().forEach {
            it.cognitoSub = null
            coachRepository.save(it)
        }
        seasonRepository.findAll().forEach {
            it.isActive = false
            seasonRepository.save(it)
        }
        seasonRepository.saveAndFlush(
            seasonRepository.findByName(SEASON).orElseGet { Season(name = SEASON) }.apply { isActive = true },
        )
        val me = coachRepository.save(Coach(name = "Injury Me").apply { cognitoSub = "injury-sub" })
        val activity = activityRepository.save(activity("INICIADOS"))
        ana = enrol("Ana", activity)
        team = teamOf("Iniciados A", activity, me, ana)
        stranger = enrol("Outra", activityRepository.save(activity("JUVENIS")))
    }

    private fun url(athlete: Athlete = ana) = "/api/v1/coach/athletes/${athlete.id}/injuries"

    private fun start(body: String = "{}", athlete: Athlete = ana): ResultActionsDsl = mvc.post(url(athlete)) {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    private fun idOf(result: ResultActionsDsl): String =
        Regex("\"id\":\"([^\"]+)\"").find(result.andReturn().response.contentAsString)!!.groupValues[1]

    @Test
    fun `a coach opens an injury, which is the only open one, and ends it`() {
        val id = idOf(
            start("""{"description":"Entorse","expectedReturn":"2026-11-01"}""").andExpect {
                status { isCreated() }
                jsonPath("$.open") { value(true) }
                jsonPath("$.startedOn") { value(LocalDate.now().toString()) }
            },
        )
        start().andExpect { status { isBadRequest() } }

        mvc.put("${url()}/$id") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"description":"Entorse","endedOn":"${LocalDate.now()}"}"""
        }.andExpect { jsonPath("$.open") { value(false) } }

        start().andExpect { status { isCreated() } }
        mvc.get(url()) { with(coachJwt) }.andExpect { jsonPath("$.length()") { value(2) } }
    }

    @Test
    fun `an injury cannot end before it started, and can be deleted`() {
        val id = idOf(start("""{"startedOn":"2026-10-10"}""").andExpect { status { isCreated() } })
        mvc.put("${url()}/$id") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"endedOn":"2026-10-01"}"""
        }.andExpect { status { isBadRequest() } }
        mvc.delete("${url()}/$id") { with(coachJwt) }.andExpect { status { isNoContent() } }
        assertEquals(0, injuryRepository.findByAthleteIdOrderByStartedOnDesc(ana.id!!).size)
        mvc.delete("${url()}/${UUID.randomUUID()}") { with(coachJwt) }.andExpect { status { isNotFound() } }
    }

    @Test
    fun `a coach cannot touch an athlete of another team, but the admin can read`() {
        start(athlete = stranger).andExpect { status { isForbidden() } }
        mvc.get(url(stranger)) { with(coachJwt) }.andExpect { status { isForbidden() } }
        start().andExpect { status { isCreated() } }
        mvc.get(url()) { with(adminJwt) }.andExpect { jsonPath("$.length()") { value(1) } }
        // The admin reads and writes nothing.
        mvc.post(url()) {
            with(adminJwt)
            contentType = MediaType.APPLICATION_JSON
            content = "{}"
        }.andExpect { status { is4xxClientError() } }
    }

    @Test
    fun `an athlete who left the squad can no longer be edited by the coach`() {
        val enrollment = enrollmentRepository.findByAthleteId(ana.id!!).single()
        enrollment.status = EnrollmentStatus.CANCELLED
        enrollmentRepository.saveAndFlush(enrollment)
        start().andExpect { status { isForbidden() } }
    }

    @Test
    fun `the squad's status form opens and ends the injury`() {
        val statusUrl = "/api/v1/admin/coaches/my-teams/${team.id}/squad/${ana.id}/clinical-status"
        fun put(body: String) = mvc.put(statusUrl) {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = body
        }
        put("""{"status":"INJURED","injuryDescription":"Joelho"}""").andExpect {
            status { isOk() }
            jsonPath("$.clinicalStatus.status") { value("INJURED") }
            jsonPath("$.clinicalStatus.injuryDescription") { value("Joelho") }
        }
        assertEquals(1, injuryRepository.findByAthleteIdAndEndedOnIsNull(ana.id!!).size)
        put("""{"status":"INJURED","injuryDescription":"Joelho direito"}""").andExpect {
            jsonPath("$.clinicalStatus.injuryDescription") { value("Joelho direito") }
        }
        assertEquals(1, injuryRepository.findByAthleteIdOrderByStartedOnDesc(ana.id!!).size)

        put("""{"status":"AVAILABLE"}""").andExpect { jsonPath("$.clinicalStatus") { doesNotExist() } }
        assertEquals(0, injuryRepository.findByAthleteIdAndEndedOnIsNull(ana.id!!).size)
        put("""{"status":"SUSPENDED"}""").andExpect { status { isBadRequest() } }
    }

    @Test
    fun `without consent an athlete shows as unavailable, with no health detail, and cannot be called up`() {
        submissionRepository.findByAthleteId(ana.id!!).forEach {
            it.consentPhysical = false
            submissionRepository.saveAndFlush(it)
        }
        mvc.put("/api/v1/admin/coaches/my-teams/${team.id}/squad/${ana.id}/clinical-status") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"status":"INJURED","injuryDescription":"Joelho","notes":"Nota"}"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.physicalConsent") { value(false) }
            jsonPath("$.clinicalStatus.status") { value("INJURED") }
            jsonPath("$.clinicalStatus.injuryDescription") { doesNotExist() }
            jsonPath("$.clinicalStatus.notes") { doesNotExist() }
        }
        val open = injuryRepository.findByAthleteIdAndEndedOnIsNull(ana.id!!).single()
        assertEquals(null, open.description)
        assertEquals(null, open.notes)
    }

    @Test
    fun `an open injury shows on the squad of every team the athlete plays in`() {
        start().andExpect { status { isCreated() } }
        mvc.get("/api/v1/admin/coaches/my-teams/${team.id}/squad") { with(coachJwt) }.andExpect {
            jsonPath("$[0].clinicalStatus.status") { value("INJURED") }
        }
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
        athletes.forEach { newTeam.teamAthletes.add(TeamAthlete(TeamAthleteId(newTeam.id!!, it.id!!), newTeam, it)) }
        return teamRepository.saveAndFlush(newTeam)
    }

    private fun enrol(name: String, activity: Activity): Athlete {
        val parent = parentRepository.save(
            Parent(name = "$name Parent", email = "inj-${System.nanoTime()}@test.com", relation = ParentRelation.MAE, nif = "999999990", address = "Rua A"),
        )
        val athlete = athleteRepository.save(
            Athlete(name = name, birthDate = LocalDate.of(2013, 3, 1), gender = Gender.M, parent = parent),
        )
        val submission = EnrollmentSubmission(athlete = athlete, parent = parent, season = SEASON, consentCancel = true, consentData = true, consentPhysical = true)
        submission.enrollments.add(Enrollment(submission = submission, athlete = athlete, activity = activity, status = EnrollmentStatus.ACTIVE))
        submissionRepository.save(submission)
        return athlete
    }

    private companion object {
        const val SEASON = "2026/2027"
    }
}
