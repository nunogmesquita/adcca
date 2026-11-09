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
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.MeasurementKind
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AssessmentRepository
import pt.adcca.repository.AthleteInjuryRepository
import pt.adcca.repository.AthleteMeasurementRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.MetricDefinitionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamRepository

/** A team's testing sessions, the club's list of tests, and the squad's physical overview. */
class AssessmentIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var metricRepository: MetricDefinitionRepository
    @Autowired private lateinit var assessmentRepository: AssessmentRepository
    @Autowired private lateinit var measurementRepository: AthleteMeasurementRepository
    @Autowired private lateinit var injuryRepository: AthleteInjuryRepository

    private lateinit var mvc: MockMvc
    private lateinit var team: Team
    private lateinit var foreign: Team
    private lateinit var ana: Athlete
    private lateinit var rui: Athlete
    private lateinit var anaSubmission: EnrollmentSubmission
    private lateinit var cmj: UUID
    private lateinit var weight: UUID

    private val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))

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
        seasonRepository.saveAndFlush(seasonRepository.findByName(SEASON).orElseGet { Season(name = SEASON) }.apply { isActive = true })
        val me = coachRepository.save(Coach(name = "Assess Me").apply { cognitoSub = "assess-sub" })
        val activity = activityRepository.save(activity("INICIADOS"))
        ana = enrol("Ana", activity, consent = true)
        rui = enrol("Rui", activity, consent = null)
        team = teamOf("Iniciados A", activity, me, ana, rui)
        foreign = teamOf("Juvenis", activityRepository.save(activity("JUVENIS")), coachRepository.save(Coach(name = "Other")))
        cmj = metricRepository.findAllByOrderByBuiltinDescNameAsc().first { it.code == "CMJ" }.id!!
        weight = metricRepository.findAllByOrderByBuiltinDescNameAsc().first { it.code == "PESO" }.id!!
    }

    private fun base(of: Team = team) = "/api/v1/admin/coaches/my-teams/${of.id}"

    private fun save(body: String, id: String? = null, of: Team = team): ResultActionsDsl {
        val url = if (id == null) "${base(of)}/assessments" else "${base(of)}/assessments/$id"
        return if (id == null) {
            mvc.post(url) {
                with(coachJwt)
                contentType = MediaType.APPLICATION_JSON
                content = body
            }
        } else {
            mvc.put(url) {
                with(coachJwt)
                contentType = MediaType.APPLICATION_JSON
                content = body
            }
        }
    }

    private fun idOf(result: ResultActionsDsl) =
        Regex("\"id\":\"([^\"]+)\"").find(result.andReturn().response.contentAsString)!!.groupValues[1]

    private fun values(vararg v: Triple<Athlete, UUID, String>) =
        v.joinToString(",", "[", "]") { (a, m, x) -> """{"athleteId":"${a.id}","metricId":"$m","value":$x}""" }

    @Test
    fun `a testing session is saved with a result per athlete and test, and read back`() {
        val id = idOf(
            save("""{"assessedOn":"2026-10-10","title":"Início de época","values":${values(Triple(ana, cmj, "31.5"))}}""")
                .andExpect {
                    status { isCreated() }
                    jsonPath("$.version") { value(0) }
                    jsonPath("$.values[0].value") { value(31.5) }
                },
        )
        mvc.get("${base()}/assessments") { with(coachJwt) }.andExpect {
            jsonPath("$[0].title") { value("Início de época") }
            jsonPath("$[0].athletes") { value(1) }
            jsonPath("$[0].values") { value(1) }
        }
        mvc.get("${base()}/assessments/$id") { with(coachJwt) }.andExpect { jsonPath("$.values.length()") { value(1) } }
    }

    @Test
    fun `saving again replaces the results and needs the loaded version`() {
        val id = idOf(save("""{"assessedOn":"2026-10-10","values":${values(Triple(ana, cmj, "30"))}}"""))
        save("""{"assessedOn":"2026-10-11","version":0,"values":${values(Triple(ana, cmj, "32"))}}""", id).andExpect {
            status { isOk() }
            jsonPath("$.version") { value(1) }
            jsonPath("$.assessedOn") { value("2026-10-11") }
            jsonPath("$.values[0].value") { value(32.0) }
        }
        save("""{"assessedOn":"2026-10-11","version":0,"values":[]}""", id).andExpect { status { isConflict() } }
    }

    @Test
    fun `results are refused for an athlete without consent, outside the squad, repeated or malformed`() {
        save("""{"assessedOn":"2026-10-10","values":${values(Triple(rui, cmj, "30"))}}""")
            .andExpect { status { isBadRequest() } }
        val outsider = enrol("Fora", activityRepository.save(activity("INFANTIS")), consent = true)
        save("""{"assessedOn":"2026-10-10","values":${values(Triple(outsider, cmj, "30"))}}""")
            .andExpect { status { isBadRequest() } }
        save("""{"assessedOn":"2026-10-10","values":${values(Triple(ana, cmj, "30"), Triple(ana, cmj, "31"))}}""")
            .andExpect { status { isBadRequest() } }
        save("""{"assessedOn":"2026-10-10","values":${values(Triple(ana, cmj, "-1"))}}""")
            .andExpect { status { isBadRequest() } }
        save("""{"assessedOn":"2026-10-10","values":[{"athleteId":"${ana.id}","metricId":"${UUID.randomUUID()}","value":3}]}""")
            .andExpect { status { isBadRequest() } }
        save("""{"values":[]}""").andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a coach cannot use another team's sessions`() {
        val id = idOf(save("""{"assessedOn":"2026-10-10","values":[]}"""))
        mvc.get("${base(foreign)}/assessments") { with(coachJwt) }.andExpect { status { isForbidden() } }
        mvc.get("${base(foreign)}/assessments/$id") { with(coachJwt) }.andExpect { status { isForbidden() } }
        mvc.get("${base()}/assessments/${UUID.randomUUID()}") { with(coachJwt) }.andExpect { status { isNotFound() } }
    }

    @Test
    fun `withdrawing consent hides the results already recorded`() {
        val id = idOf(save("""{"assessedOn":"2026-10-10","values":${values(Triple(ana, cmj, "30"))}}"""))
        anaSubmission.consentPhysical = false
        submissionRepository.saveAndFlush(anaSubmission)
        mvc.get("${base()}/assessments/$id") { with(coachJwt) }.andExpect { jsonPath("$.values.length()") { value(0) } }
    }

    @Test
    fun `weight and height results also become the athlete's measurements, once per day`() {
        val id = idOf(save("""{"assessedOn":"2026-10-10","values":${values(Triple(ana, weight, "47.6"))}}"""))
        assertEquals(48, athleteRepository.findById(ana.id!!).get().weight)
        save("""{"assessedOn":"2026-10-10","version":0,"values":${values(Triple(ana, weight, "48.2"))}}""", id)
            .andExpect { status { isOk() } }
        assertEquals(48, athleteRepository.findById(ana.id!!).get().weight)
        val history = measurementRepository.findByAthleteIdAndKindOrderByMeasuredOnDescCreatedAtDesc(ana.id!!, MeasurementKind.WEIGHT)
        assertEquals(1, history.size)
    }

    @Test
    fun `deleting a session removes its results`() {
        val id = idOf(save("""{"assessedOn":"2026-10-10","values":${values(Triple(ana, cmj, "30"))}}"""))
        mvc.delete("${base()}/assessments/$id") { with(coachJwt) }.andExpect { status { isNoContent() } }
        assertEquals(0, assessmentRepository.count())
    }

    @Test
    fun `the club's tests are listed and coaches add their own`() {
        mvc.get("/api/v1/coach/metrics") { with(coachJwt) }.andExpect {
            jsonPath("$.length()") { value(29) }
            jsonPath("$[?(@.code=='SPRINT_10')].unit") { value("s") }
            jsonPath("$[?(@.code=='AGILIDADE_93639')].higherIsBetter") { value(false) }
            jsonPath("$[?(@.code=='SPRINT_10')].higherIsBetter") { value(false) }
        }
        val created = mvc.post("/api/v1/coach/metrics") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"name":"Flexões","unit":"rep","higherIsBetter":true}"""
        }.andExpect {
            status { isCreated() }
            jsonPath("$.builtin") { value(false) }
        }
        val id = idOf(created)
        mvc.put("/api/v1/coach/metrics/$id") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"name":"Flexões em 1 min","unit":"rep","higherIsBetter":true}"""
        }.andExpect { jsonPath("$.name") { value("Flexões em 1 min") } }
        mvc.put("/api/v1/coach/metrics/$cmj") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"name":"Outro","higherIsBetter":true}"""
        }.andExpect { status { isBadRequest() } }
        mvc.post("/api/v1/coach/metrics") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"unit":"s"}"""
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `the physical overview shows consent, open injuries and load flags per athlete`() {
        injuryRepository.saveAndFlush(AthleteInjury(athleteId = rui.id!!, startedOn = LocalDate.now(), description = "Joelho"))
        mvc.get("${base()}/physical") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$[?(@.name=='Ana')].consent") { value(true) }
            jsonPath("$[?(@.name=='Ana')].weekLoad") { value(0) }
            jsonPath("$[?(@.name=='Rui')].consent") { value(false) }
            jsonPath("$[?(@.name=='Rui')].injury.startedOn") { exists() }
            jsonPath("$[?(@.name=='Rui')].injury.description") { value(org.hamcrest.Matchers.contains(org.hamcrest.Matchers.nullValue())) }
        }
        mvc.get("${base(foreign)}/physical") { with(coachJwt) }.andExpect { status { isForbidden() } }
    }

    @Test
    fun `load numbers wait for U15`() {
        val infantis = activityRepository.save(activity("Infantis"))
        val young = teamOf("Infantis", infantis, team.coaches.first(), enrol("Rita", infantis, consent = true))
        mvc.get("${base(young)}/physical") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$[0].consent") { value(true) }
            jsonPath("$[0].weekLoad") { value(org.hamcrest.Matchers.nullValue()) }
        }
    }

    @Test
    fun `a session keeps its window, its protocol and the session it repeats`() {
        val first = idOf(save("""{"assessedOn":"2026-09-01","window":"PRE_SEASON","values":${values(Triple(ana, cmj, "30"))}}"""))
        val body = """{"assessedOn":"2026-09-04","retestOf":"$first",
            "protocol":{"device":"My Jump","frameRate":240,"surface":"Pavilhão"},"values":${values(Triple(ana, cmj, "31"))}}"""
        val id = idOf(save(body).andExpect { status { isCreated() } })
        mvc.get("${base()}/assessments/$id") { with(coachJwt) }.andExpect {
            jsonPath("$.retestOf") { value(first) }
            jsonPath("$.protocol.device") { value("My Jump") }
            jsonPath("$.protocol.frameRate") { value(240) }
        }
        mvc.get("${base()}/assessments") { with(coachJwt) }.andExpect {
            jsonPath("$[1].window") { value("PRE_SEASON") }
            jsonPath("$[0].retestOf") { value(first) }
        }
    }

    @Test
    fun `a retest must repeat an earlier session of the same team`() {
        val later = idOf(save("""{"assessedOn":"2026-10-01","values":[]}"""))
        save("""{"assessedOn":"2026-09-01","retestOf":"$later","values":[]}""").andExpect { status { isBadRequest() } }
        save("""{"assessedOn":"2026-09-01","retestOf":"${UUID.randomUUID()}","values":[]}""")
            .andExpect { status { isBadRequest() } }
    }

    @Test
    fun `the RSA decrement is worked out from best and mean and is not offered as a test`() {
        val metrics = metricRepository.findAllByOrderByBuiltinDescNameAsc().associateBy { it.code }
        val best = metrics.getValue("RSA_MELHOR").id!!
        val mean = metrics.getValue("RSA_MEDIA").id!!
        val decrement = metrics.getValue("RSA_DECREMENTO").id!!
        val body = values(Triple(ana, best, "4.00"), Triple(ana, mean, "4.20"), Triple(ana, decrement, "99"))
        save("""{"assessedOn":"2026-10-10","values":$body}""").andExpect {
            status { isCreated() }
            jsonPath("$.values[?(@.metricId == '$decrement')].value") { value(5.0) }
            jsonPath("$.values.length()") { value(3) }
        }
        mvc.get("/api/v1/coach/metrics") { with(coachJwt) }.andExpect {
            jsonPath("$[?(@.code == 'RSA_DECREMENTO')]") { isEmpty() }
            jsonPath("$[?(@.code == 'FIET')].unit") { value("m") }
        }
    }

    @Test
    fun `two sessions compare each player against the noise, and a retest tightens it`() {
        val activity = team.activity
        val squad = listOf(ana) + listOf("Bia", "Caio", "Dani").map { enrol(it, activity, consent = true) }
        squad.drop(1).forEach { team.teamAthletes.add(TeamAthlete(TeamAthleteId(team.id!!, it.id!!), team, it)) }
        teamRepository.saveAndFlush(team)
        fun session(date: String, window: String, retestOf: String?, vararg results: String): String {
            val rows = squad.zip(results).map { (a, v) -> Triple(a, cmj, v) }.toTypedArray()
            val link = retestOf?.let { ""","retestOf":"$it"""" }.orEmpty()
            return idOf(save("""{"assessedOn":"$date","window":"$window"$link,"values":${values(*rows)}}"""))
        }
        val from = session("2026-09-01", "PRE_SEASON", null, "30", "31", "32", "33")
        val to = session("2026-12-15", "MID_SEASON", null, "32", "31.1", "32", "33")
        val url = "${base()}/fitness/compare?from=$from&to=$to"

        mvc.get(url) { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.metrics[0].typicalError") { value(org.hamcrest.Matchers.nullValue()) }
            jsonPath("$.metrics[0].players[?(@.name == 'Ana')].verdict") { value("IMPROVED") }
            jsonPath("$.metrics[0].players[?(@.name == 'Bia')].verdict") { value("NOISE") }
        }

        session("2026-09-04", "PRE_SEASON", from, "33", "28", "35", "33")
        mvc.get(url) { with(coachJwt) }.andExpect {
            jsonPath("$.metrics[0].typicalError") { isNumber() }
            jsonPath("$.metrics[0].players[?(@.name == 'Ana')].verdict") { value("NOISE") }
        }
    }

    @Test
    fun `a comparison leaves out athletes without consent and is closed to other teams`() {
        val from = idOf(save("""{"assessedOn":"2026-09-01","values":${values(Triple(ana, cmj, "30"))}}"""))
        val to = idOf(save("""{"assessedOn":"2026-12-01","values":${values(Triple(ana, cmj, "31"))}}"""))
        anaSubmission.consentPhysical = false
        submissionRepository.saveAndFlush(anaSubmission)
        mvc.get("${base()}/fitness/compare?from=$from&to=$to") { with(coachJwt) }.andExpect {
            jsonPath("$.metrics.length()") { value(0) }
        }
        mvc.get("${base(foreign)}/fitness/compare?from=$from&to=$to") { with(coachJwt) }
            .andExpect { status { is4xxClientError() } }
    }

    private fun growthOf(athlete: Athlete) = mvc.get("/api/v1/coach/athletes/${athlete.id}/growth") { with(coachJwt) }

    private fun saveHeights(athlete: Athlete, father: String, mother: String) =
        mvc.put("/api/v1/coach/athletes/${athlete.id}/parent-heights") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"fatherHeight":$father,"motherHeight":$mother}"""
        }

    private fun allowParentHeights() {
        anaSubmission.consentParentHeights = true
        submissionRepository.saveAndFlush(anaSubmission)
    }

    @Test
    fun `a height keeps its decimal and the athlete shows it rounded`() {
        val height = metricRepository.findAllByOrderByBuiltinDescNameAsc().first { it.code == "ALTURA" }.id!!
        save("""{"assessedOn":"2026-10-10","values":${values(Triple(ana, height, "158.4"))}}""")
        assertEquals(158, athleteRepository.findById(ana.id!!).orElseThrow().height)
        growthOf(ana).andExpect {
            status { isOk() }
            jsonPath("$.heights[0].value") { value(158.4) }
        }
    }

    @Test
    fun `parents' heights need their own consent, and the %PAH appears once they are in`() {
        val metrics = metricRepository.findAllByOrderByBuiltinDescNameAsc().associateBy { it.code }
        val rows = values(Triple(ana, metrics.getValue("ALTURA").id!!, "160"), Triple(ana, metrics.getValue("PESO").id!!, "50"))
        save("""{"assessedOn":"2026-09-01","values":$rows}""")
        saveHeights(ana, "178", "164").andExpect { status { isBadRequest() } }
        growthOf(ana).andExpect { jsonPath("$.maturity.status") { value("NO_PARENT_HEIGHTS") } }

        allowParentHeights()
        saveHeights(ana, "178", "164").andExpect { status { isOk() } }
        growthOf(ana).andExpect {
            jsonPath("$.fatherHeight") { value(178.0) }
            jsonPath("$.maturity.status") { value("ESTIMATED") }
            jsonPath("$.maturity.percentOfAdultHeight") { isNumber() }
        }
        mvc.get("${base()}/physical") { with(coachJwt) }.andExpect {
            jsonPath("$[?(@.name == 'Ana')].maturity.status") { value("ESTIMATED") }
            jsonPath("$[?(@.name == 'Rui')].maturity") { value(org.hamcrest.Matchers.hasItem(org.hamcrest.Matchers.nullValue())) }
        }
    }

    @Test
    fun `without the physical consent growth is locked, whatever the other answer`() {
        allowParentHeights()
        growthOf(rui).andExpect {
            jsonPath("$.consent") { value(false) }
            jsonPath("$.heights.length()") { value(0) }
        }
        saveHeights(rui, "178", "164").andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a team below U13 does not show the %PAH`() {
        val petizes = activityRepository.save(activity("PETIZES"))
        val coach = team.coaches.first()
        val rita = enrol("Rita", petizes, consent = true)
        val young = teamOf("Petizes", petizes, coach, rita)
        mvc.get("${base(young)}/physical") { with(coachJwt) }.andExpect {
            jsonPath("$[0].maturity") { value(org.hamcrest.Matchers.nullValue()) }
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

    private fun enrol(name: String, activity: Activity, consent: Boolean?): Athlete {
        val parent = parentRepository.save(
            Parent(name = "$name Parent", email = "ass-${System.nanoTime()}@test.com", relation = ParentRelation.MAE, nif = "999999990", address = "Rua A"),
        )
        val athlete = athleteRepository.save(
            Athlete(name = name, birthDate = LocalDate.of(2013, 3, 1), gender = Gender.M, parent = parent),
        )
        val created = EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = SEASON,
            consentCancel = true,
            consentData = true,
            consentPhysical = consent,
        )
        created.enrollments.add(Enrollment(submission = created, athlete = athlete, activity = activity, status = EnrollmentStatus.ACTIVE))
        val saved = submissionRepository.save(created)
        if (name == "Ana") anaSubmission = saved
        return athlete
    }

    private companion object {
        const val SEASON = "2026/2027"
    }
}
