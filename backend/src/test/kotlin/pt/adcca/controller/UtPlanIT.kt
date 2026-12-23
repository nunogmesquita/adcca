package pt.adcca.controller

import java.math.BigDecimal
import java.time.Instant
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.jdbc.core.JdbcTemplate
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
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.UtPlanExerciseRepository
import pt.adcca.repository.UtPlanRepository
import pt.adcca.service.ReferencialService

/** The plan of a training session and the club's templates, over HTTP. */
class UtPlanIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var jdbc: JdbcTemplate
    @Autowired private lateinit var referencial: ReferencialService
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var eventRepository: TeamEventRepository
    @Autowired private lateinit var planRepository: UtPlanRepository
    @Autowired private lateinit var planExerciseRepository: UtPlanExerciseRepository

    private lateinit var mvc: MockMvc
    private lateinit var me: Coach
    private lateinit var team: Team
    private lateinit var foreign: Team
    private lateinit var training: TeamEvent
    private lateinit var game: TeamEvent

    private val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        coachRepository.findAll().forEach {
            it.cognitoSub = null
            coachRepository.save(it)
        }
        seasonRepository.saveAndFlush(Season(name = SEASON).apply { isActive = true })
        me = coachRepository.save(Coach(name = "Plan Me").apply { cognitoSub = "plan-sub" })
        team = teamOf("Iniciados A", "INICIADOS", me)
        foreign = teamOf("Juvenis", "JUVENIS", coachRepository.save(Coach(name = "Plan Other")))
        training = event(team, TeamEventType.TRAINING)
        game = event(team, TeamEventType.GAME)
    }

    private fun planUrl(of: TeamEvent, in_: Team = team) =
        "/api/v1/admin/coaches/my-teams/${in_.id}/calendar/events/${of.id}/plan"

    private fun savePlan(body: String, of: TeamEvent = training, in_: Team = team): ResultActionsDsl =
        mvc.put(planUrl(of, in_)) {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = body
        }

    private fun exercise(name: String, part: String, minutes: Int = 10, reps: Int = 2) =
        """{"content":{"name":"$name","part":"$part","durationSeconds":${minutes * 60},"repetitions":$reps}}"""

    private val twoExercises = """
        {"objectives":"Pressão pós-perda","material":"12 cones","observations":"Bom ritmo",
         "exercises":[${exercise("Rondo", "INITIAL")},${exercise("Jogo 5x5", "MAIN", 15, 3)}]}
    """.trimIndent()

    @Test
    fun `a session without a plan answers an empty one`() {
        mvc.get(planUrl(training)) { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.exists") { value(false) }
            jsonPath("$.exercises.length()") { value(0) }
        }
    }

    @Test
    fun `the goalkeepers' own lane is on by default, kept per plan, and the next plan takes the last one`() {
        mvc.get(planUrl(training)) { with(coachJwt) }.andExpect { jsonPath("$.splitGoalkeepers") { value(true) } }
        savePlan("""{"exercises":[],"splitGoalkeepers":false}""").andExpect {
            jsonPath("$.splitGoalkeepers") { value(false) }
        }
        // An older page that leaves it out changes nothing.
        savePlan("""{"version":0,"exercises":[]}""").andExpect { jsonPath("$.splitGoalkeepers") { value(false) } }
        val next = event(team, TeamEventType.TRAINING)
        mvc.get(planUrl(next)) { with(coachJwt) }.andExpect { jsonPath("$.splitGoalkeepers") { value(false) } }
        savePlan("""{"exercises":[]}""", of = next).andExpect { jsonPath("$.splitGoalkeepers") { value(false) } }
    }

    @Test
    fun `the calendar marks a training complete once its plan is saved, until the plan is deleted`() {
        val day = java.time.LocalDate.ofInstant(training.startsAt, java.time.ZoneId.of("Europe/Lisbon"))
        val calendar = "/api/v1/admin/coaches/my-teams/${team.id}/calendar?from=$day&to=$day"
        fun expectSaved(saved: Boolean) = mvc.get(calendar) { with(coachJwt) }.andExpect {
            jsonPath("$.events[?(@.id=='${training.id}')].planSaved") {
                value(org.hamcrest.Matchers.contains(saved))
            }
        }
        expectSaved(false)
        savePlan("""{"exercises":[]}""").andExpect { status { isOk() } }
        expectSaved(true)
        mvc.delete(planUrl(training)) { with(coachJwt) }.andExpect { status { is2xxSuccessful() } }
        expectSaved(false)
    }

    @Test
    fun `a plan is saved with its exercises in order and read back`() {
        savePlan(twoExercises).andExpect {
            status { isOk() }
            jsonPath("$.exists") { value(true) }
            jsonPath("$.version") { value(0) }
            jsonPath("$.exercises[0].content.name") { value("Rondo") }
            jsonPath("$.exercises[1].content.durationSeconds") { value(900) }
        }
        mvc.get(planUrl(training)) { with(coachJwt) }.andExpect {
            jsonPath("$.objectives") { value("Pressão pós-perda") }
            jsonPath("$.material") { value("12 cones") }
            jsonPath("$.updatedByName") { value("Plan Me") }
        }
    }

    @Test
    fun `an exercise's copy in a plan keeps the material it needs`() {
        val rondo = """{"content":{"name":"Rondo","part":"MAIN",
            "materials":[{"item":"CONES","quantity":5},{"item":"BOLAS","quantity":2}]}}"""
        savePlan("""{"exercises":[$rondo]}""").andExpect {
            status { isOk() }
            jsonPath("$.exercises[0].content.materials.length()") { value(2) }
            jsonPath("$.exercises[0].content.materials[0].item") { value("CONES") }
            jsonPath("$.exercises[0].content.materials[0].quantity") { value(5) }
        }
    }

    @Test
    fun `a training starts from another team's plan, without what was written after it`() {
        val theirs = event(foreign, TeamEventType.TRAINING)
        foreign.coaches.add(me)
        foreign = teamRepository.saveAndFlush(foreign)
        savePlan(
            """{"objectives":"Pressão","observations":"Só para mim","actualMinutes":70,
            "exercises":[{"notDone":true,"content":{"name":"Rondo","part":"INITIAL","durationSeconds":600}}]}""",
            theirs,
            foreign,
        ).andExpect { status { isOk() } }
        foreign.coaches.removeIf { it.id == me.id }
        foreign = teamRepository.saveAndFlush(foreign)
        savePlan(twoExercises).andExpect { status { isOk() } }

        val base = "/api/v1/admin/coaches/my-teams/${team.id}/plan-sources"
        mvc.get(base) { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(2) }
            jsonPath("$[0].teamName") { value("Iniciados A") }
            jsonPath("$[1].teamName") { value("Juvenis") }
        }
        mvc.get("$base/${foreign.id}") { with(coachJwt) }.andExpect {
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].objectives[0]") { value("Pressão") }
            jsonPath("$[0].exerciseCount") { value(1) }
            jsonPath("$[0].totalMinutes") { value(10) }
        }
        mvc.get("$base/${foreign.id}/${theirs.id}") { with(coachJwt) }.andExpect {
            jsonPath("$.exercises[0].content.name") { value("Rondo") }
            jsonPath("$.exercises[0].notDone") { value(false) }
            jsonPath("$.observations") { doesNotExist() }
            jsonPath("$.actualMinutes") { doesNotExist() }
        }
        // A training is only found through its own team.
        mvc.get("$base/${team.id}/${theirs.id}") { with(coachJwt) }.andExpect { status { isNotFound() } }
    }

    @Test
    fun `a plan saved before exercises had tags still opens`() {
        savePlan("""{"exercises":[${exercise("Rondo", "INITIAL")}]}""").andExpect { status { isOk() } }
        jdbc.update("UPDATE ut_plan_exercises SET content = content - 'details'")
        mvc.get(planUrl(training)) { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.exercises[0].content.details.principles.length()") { value(0) }
        }
    }

    @Test
    fun `the form keeps goals, minutes, what was not done and the review`() {
        val principle = referencial.referencial().principles.first().code
        savePlan(
            """{"goals":[{"text":" Fechar a linha de passe ","principle":"$principle"}],
            "actualMinutes":80,"physicalEmphasis":"Resistência",
            "review":{"enjoyed":5,"sessionObjectives":3},
            "exercises":[{"notDone":true,"content":{"name":"Rondo","part":"INITIAL"}}]}""",
        ).andExpect {
            status { isOk() }
            jsonPath("$.goals[0].text") { value("Fechar a linha de passe") }
            jsonPath("$.plannedRpe") { doesNotExist() }
            jsonPath("$.actualMinutes") { value(80) }
            jsonPath("$.prevention") { doesNotExist() }
            jsonPath("$.review.enjoyed") { value(5) }
            jsonPath("$.exercises[0].notDone") { value(true) }
        }
    }

    @Test
    fun `refuses a dose or review outside the scale`() {
        savePlan("""{"actualMinutes":301}""").andExpect { status { isBadRequest() } }
        savePlan("""{"review":{"enjoyed":6}}""").andExpect { status { isBadRequest() } }
        savePlan("""{"goals":[{"text":"x","principle":"NOPE"}]}""").andExpect { status { isBadRequest() } }
    }

    @Test
    fun `saving replaces the exercises and needs the loaded version`() {
        savePlan(twoExercises).andExpect { status { isOk() } }
        savePlan("""{"version":0,"exercises":[${exercise("Só um", "FINAL")}]}""").andExpect {
            status { isOk() }
            jsonPath("$.version") { value(1) }
            jsonPath("$.exercises.length()") { value(1) }
        }
        // A save based on the old version is refused instead of overwriting.
        savePlan("""{"version":0,"exercises":[]}""").andExpect { status { isConflict() } }
        // So is a first save when a plan already exists.
        savePlan("""{"exercises":[]}""").andExpect { status { isConflict() } }
        assertEquals(1, planExerciseRepository.count())
    }

    @Test
    fun `the library exercise a copy came from is remembered`() {
        val source = UUID.randomUUID()
        savePlan(
            """{"exercises":[{"sourceExerciseId":"$source","sourceVersion":3,
                "content":{"name":"Rondo","part":"INITIAL"}}]}""",
        ).andExpect {
            jsonPath("$.exercises[0].sourceExerciseId") { value(source.toString()) }
            jsonPath("$.exercises[0].sourceVersion") { value(3) }
        }
    }

    @Test
    fun `only training sessions of the coach's own teams have a plan`() {
        savePlan(twoExercises, game).andExpect { status { isBadRequest() } }
        val foreignTraining = event(foreign, TeamEventType.TRAINING)
        savePlan(twoExercises, foreignTraining, foreign).andExpect { status { isForbidden() } }
        // Another coach's futsal session is read, never planned.
        mvc.get(planUrl(foreignTraining, foreign)) { with(coachJwt) }.andExpect { status { isOk() } }
        // A session of another team is not found through this team.
        savePlan(twoExercises, foreignTraining).andExpect { status { isNotFound() } }
    }

    @Test
    fun `invalid exercises in a plan are refused`() {
        savePlan("""{"exercises":[{"content":{"part":"MAIN"}}]}""").andExpect { status { isBadRequest() } }
        savePlan("""{"exercises":[{"sourceVersion":1}]}""").andExpect { status { isBadRequest() } }
        savePlan("""{"exercises":[${exercise("x", "MAIN", 999)}]}""").andExpect { status { isBadRequest() } }
        val many = (1..31).joinToString(",") { exercise("e$it", "MAIN") }
        savePlan("""{"exercises":[$many]}""").andExpect { status { isBadRequest() } }
    }

    @Test
    fun `deleting a plan or its session removes it`() {
        savePlan(twoExercises).andExpect { status { isOk() } }
        mvc.delete(planUrl(training)) { with(coachJwt) }.andExpect { status { isNoContent() } }
        assertEquals(0, planRepository.count())

        savePlan(twoExercises).andExpect { status { isOk() } }
        eventRepository.delete(training)
        eventRepository.flush()
        assertEquals(0, planRepository.count())
        assertEquals(0, planExerciseRepository.count())
    }

    @Test
    fun `templates are listed by the sport they are for`() {
        listOf("Futsal" to "Pressão", "Voleibol" to "Bloco").forEach { (sport, name) ->
            mvc.post("/api/v1/coach/ut-templates") {
                with(coachJwt)
                contentType = MediaType.APPLICATION_JSON
                content = """{"name":"$name","sport":"$sport","exercises":[${exercise("Rondo", "INITIAL", 10, 2)}]}"""
            }.andExpect { status { isCreated() } }
        }
        mvc.get("/api/v1/coach/ut-templates?sport=Voleibol") { with(coachJwt) }.andExpect {
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].name") { value("Bloco") }
            jsonPath("$[0].sport") { value("Voleibol") }
        }
        mvc.get("/api/v1/coach/ut-templates") { with(coachJwt) }.andExpect { jsonPath("$.length()") { value(2) } }
    }

    @Test
    fun `templates are shared by the club and deleted only by their author`() {
        val created = mvc.post("/api/v1/coach/ut-templates") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"name":"Treino de pressão","objectives":"Pressão","exercises":[${exercise("Rondo", "INITIAL", 10, 2)}]}"""
        }.andExpect {
            status { isCreated() }
            jsonPath("$.name") { value("Treino de pressão") }
            jsonPath("$.exercises.length()") { value(1) }
        }.andReturn().response.contentAsString
        val id = Regex("\"id\":\"([^\"]+)\"").find(created)!!.groupValues[1]

        mvc.get("/api/v1/coach/ut-templates") { with(coachJwt) }.andExpect {
            jsonPath("$[0].exerciseCount") { value(1) }
            jsonPath("$[0].totalMinutes") { value(20) }
            jsonPath("$[0].authorName") { value("Plan Me") }
        }
        mvc.get("/api/v1/coach/ut-templates/$id") { with(coachJwt) }.andExpect {
            jsonPath("$.exercises[0].content.name") { value("Rondo") }
        }
        // A template is not a session's plan, so it never shows up as one.
        assertEquals(0, planRepository.findByEventId(training.id!!)?.let { 1 } ?: 0)

        mvc.post("/api/v1/coach/ut-templates") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"exercises":[]}"""
        }.andExpect { status { isBadRequest() } }

        val other = coachRepository.findAll().first { it.name == "Plan Other" }
        val template = planRepository.findById(UUID.fromString(id)).get()
        template.createdBy = other.id
        planRepository.save(template)
        mvc.delete("/api/v1/coach/ut-templates/$id") { with(coachJwt) }.andExpect { status { isForbidden() } }
        mvc.get("/api/v1/coach/ut-templates/${UUID.randomUUID()}") { with(coachJwt) }
            .andExpect { status { isNotFound() } }
    }

    @Test
    fun `anonymous callers are refused`() {
        mvc.get(planUrl(training)).andExpect { status { isUnauthorized() } }
        mvc.get("/api/v1/coach/ut-templates").andExpect { status { isUnauthorized() } }
    }

    private fun event(of: Team, type: TeamEventType): TeamEvent =
        eventRepository.saveAndFlush(
            TeamEvent(of.id!!, type, null, Instant.parse("2026-10-13T17:00:00Z"), Instant.parse("2026-10-13T18:30:00Z")),
        )

    private fun teamOf(name: String, level: String, staff: Coach): Team {
        val activity = activityRepository.save(
            Activity(
                sport = "Futsal",
                level = level,
                season = SEASON,
                price = BigDecimal("30.00"),
                location = "Pavilhão",
                program = "Regular",
            ),
        )
        val newTeam = Team(name = name, activity = activity)
        newTeam.coaches.add(staff)
        return teamRepository.saveAndFlush(newTeam)
    }

    private companion object {
        const val SEASON = "2026/2027"
    }
}
