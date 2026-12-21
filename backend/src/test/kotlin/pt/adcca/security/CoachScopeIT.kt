package pt.adcca.security

import java.math.BigDecimal
import java.time.LocalDate
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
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
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamRepository

/**
 * The read routes the coach panel shares with admins return only the activities of the teams the
 * coach is on the staff of this season, those teams' athletes and their parents, without government
 * ids or documents.
 */
class CoachScopeIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext

    @Autowired private lateinit var seasonRepository: SeasonRepository

    @Autowired private lateinit var coachRepository: CoachRepository

    @Autowired private lateinit var activityRepository: ActivityRepository

    @Autowired private lateinit var parentRepository: ParentRepository

    @Autowired private lateinit var athleteRepository: AthleteRepository

    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository

    @Autowired private lateinit var teamRepository: TeamRepository

    @Autowired private lateinit var enrollmentRepository: EnrollmentRepository

    private lateinit var mvc: MockMvc
    private lateinit var ownActivity: Activity
    private lateinit var otherActivity: Activity
    private lateinit var ownAthlete: Athlete
    private lateinit var otherAthlete: Athlete
    private lateinit var coach: Coach

    // With Cognito disabled in tests, the coach is resolved as the first coach with a cognito sub.
    private val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        seasonRepository.saveAndFlush(Season(name = SEASON).apply { isActive = true })
        coach = coachRepository.save(Coach(name = "Scoped Coach").apply { cognitoSub = "scoped-coach-sub" })
        ownActivity = activityRepository.save(activity("Futsal", coach))
        otherActivity = activityRepository.save(activity("Xadrez", null))
        ownAthlete = enrol("Own Athlete", ownActivity)
        otherAthlete = enrol("Other Athlete", otherActivity)
        teamOf("Own Team", ownActivity, coach, ownAthlete)
    }

    @Test
    fun `athlete list only contains the coach's athletes`() {
        mvc.get("/api/v1/admin/athletes") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].name") { value("Own Athlete") }
            jsonPath("$[0].totalMonthlyFee") { doesNotExist() }
        }
    }

    @Test
    fun `an admin who is also a coach sees only their teams in the coach panel`() {
        mvc.get("/api/v1/admin/athletes") {
            with(jwt().authorities(SimpleGrantedAuthority("ROLE_ADMIN")))
            header("X-Panel", "coach")
        }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].name") { value("Own Athlete") }
        }
    }

    @Test
    fun `the same admin still sees everyone in the admin panel`() {
        mvc.get("/api/v1/admin/athletes") { with(jwt().authorities(SimpleGrantedAuthority("ROLE_ADMIN"))) }
            .andExpect {
                status { isOk() }
                jsonPath("$.length()") { value(2) }
            }
    }

    @Test
    fun `athlete detail is redacted for the coach and refused outside scope`() {
        mvc.get("/api/v1/admin/athletes/${ownAthlete.id}") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.nif") { doesNotExist() }
            jsonPath("$.parent.nif") { doesNotExist() }
            jsonPath("$.parent.email") { exists() }
            jsonPath("$.documents.length()") { value(0) }
        }
        mvc.get("/api/v1/admin/athletes/${otherAthlete.id}") { with(coachJwt) }
            .andExpect { status { isForbidden() } }
    }

    @Test
    fun `parent detail is limited to contact data and refused outside scope`() {
        mvc.get("/api/v1/admin/parents/${ownAthlete.parent.id}") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.email") { exists() }
            jsonPath("$.nif") { doesNotExist() }
            jsonPath("$.address") { doesNotExist() }
        }
        mvc.get("/api/v1/admin/parents/${otherAthlete.parent.id}") { with(coachJwt) }
            .andExpect { status { isForbidden() } }
        mvc.get("/api/v1/admin/parents") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
        }
    }

    @Test
    fun `activities are limited to the ones the coach runs`() {
        mvc.get("/api/v1/admin/activities") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].sport") { value("Futsal") }
        }
        mvc.get("/api/v1/admin/activities/${otherActivity.id}/athletes") { with(coachJwt) }
            .andExpect { status { isForbidden() } }
        mvc.get("/api/v1/admin/activities/${ownActivity.id}/athletes") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
        }
    }

    @Test
    fun `a coach reads every team of their sport, but lists only their own team's athletes`() {
        val staffCoach = coachRepository.save(Coach(name = "Staff Coach").apply { cognitoSub = "staff-coach-sub" })
        val shared = activityRepository.save(activity("Futsal", null).apply { level = "INICIADOS" })
        val sibling = enrol("Sibling Athlete", shared)
        val mine = enrol("Teammate", shared)
        val teamA = teamOf("Iniciados A", shared, staffCoach, mine)
        val teamB = teamOf("Iniciados B", shared, null, sibling)
        val volley = activityRepository.save(activity("Voleibol", null).apply { level = "SUB14" })
        val volleyAthlete = enrol("Volley Athlete", volley)
        val volleyTeam = teamOf("Sub-14", volley, null, volleyAthlete)

        // Only coaches with a cognito sub resolve; make the staff coach the first one.
        coachRepository.findAll().filter { it.id != staffCoach.id }.forEach {
            it.cognitoSub = null
            coachRepository.save(it)
        }

        mvc.get("/api/v1/admin/teams/${teamA.id}") { with(coachJwt) }.andExpect { status { isOk() } }
        mvc.get("/api/v1/admin/teams/${teamB.id}") { with(coachJwt) }.andExpect { status { isOk() } }
        mvc.get("/api/v1/admin/athletes/${mine.id}") { with(coachJwt) }.andExpect { status { isOk() } }
        mvc.get("/api/v1/admin/athletes/${sibling.id}") { with(coachJwt) }.andExpect { status { isForbidden() } }
        mvc.get("/api/v1/admin/activities/${shared.id}/athletes") { with(coachJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].athleteName") { value("Teammate") }
        }
        mvc.get("/api/v1/admin/teams/${volleyTeam.id}") { with(coachJwt) }.andExpect { status { isForbidden() } }
        mvc.get("/api/v1/admin/athletes/${volleyAthlete.id}") { with(coachJwt) }.andExpect { status { isForbidden() } }
    }

    @Test
    fun `an athlete whose enrollment was cancelled leaves the team coach's scope`() {
        val staffCoach = coachRepository.save(Coach(name = "Roster Coach").apply { cognitoSub = "roster-coach-sub" })
        coachRepository.findAll().filter { it.id != staffCoach.id }.forEach {
            it.cognitoSub = null
            coachRepository.save(it)
        }
        val shared = activityRepository.save(activity("Futsal", null).apply { level = "JUVENIS" })
        val stays = enrol("Stays", shared)
        val leaves = enrol("Leaves", shared)
        teamOf("Juvenis A", shared, staffCoach, stays).also { team ->
            team.teamAthletes.add(TeamAthlete(TeamAthleteId(team.id!!, leaves.id!!), team, leaves))
            teamRepository.saveAndFlush(team)
        }
        enrollmentRepository.findByAthleteId(leaves.id!!).forEach {
            it.status = EnrollmentStatus.CANCELLED
            enrollmentRepository.saveAndFlush(it)
        }

        mvc.get("/api/v1/admin/athletes/${stays.id}") { with(coachJwt) }.andExpect { status { isOk() } }
        mvc.get("/api/v1/admin/athletes/${leaves.id}") { with(coachJwt) }.andExpect { status { isForbidden() } }
    }

    @Test
    fun `the head coach of an activity reaches all its teams`() {
        val teamA = teamOf("Petizes A", ownActivity, null, ownAthlete)
        val teamB = teamOf("Petizes B", ownActivity, null, enrol("Second Athlete", ownActivity))

        mvc.get("/api/v1/admin/teams/${teamA.id}") { with(coachJwt) }.andExpect { status { isOk() } }
        mvc.get("/api/v1/admin/teams/${teamB.id}") { with(coachJwt) }.andExpect { status { isOk() } }
    }

    @Test
    fun `heading an activity no longer adds its athletes who are on no team of the coach`() {
        val unrostered = enrol("Unrostered", ownActivity)
        mvc.get("/api/v1/admin/athletes/${unrostered.id}") { with(coachJwt) }
            .andExpect { status { isForbidden() } }
        mvc.get("/api/v1/admin/activities/${ownActivity.id}/athletes") { with(coachJwt) }.andExpect {
            jsonPath("$.length()") { value(1) }
        }
    }

    @Test
    fun `last season's team counts only when the coach has none this season`() {
        val old = activityRepository.save(activity("Futsal", null).apply { season = "2025/2026" })
        val former = enrol("Former Player", old)
        val oldTeam = teamOf("Old Team", old, coach, former)
        mvc.get("/api/v1/admin/athletes/${former.id}") { with(coachJwt) }
            .andExpect { status { isForbidden() } }

        teamRepository.findAll().filter { it.id != oldTeam.id }.forEach {
            it.coaches.removeIf { c -> c.id == coach.id }
            teamRepository.saveAndFlush(it)
        }
        mvc.get("/api/v1/admin/athletes/${former.id}") { with(coachJwt) }.andExpect { status { isOk() } }
        mvc.get("/api/v1/admin/athletes/${ownAthlete.id}") { with(coachJwt) }
            .andExpect { status { isForbidden() } }
    }

    @Test
    fun `admins still see everything`() {
        val admin = jwt().authorities(SimpleGrantedAuthority("ROLE_ADMIN"))
        mvc.get("/api/v1/admin/athletes") { with(admin) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(2) }
        }
        mvc.get("/api/v1/admin/athletes/${otherAthlete.id}") { with(admin) }.andExpect {
            status { isOk() }
            jsonPath("$.nif") { value("111111111") }
        }
    }

    private fun activity(sport: String, coach: Coach?) = Activity(
        sport = sport,
        level = "PETIZES",
        season = SEASON,
        price = BigDecimal("30.00"),
        location = "Pavilhão",
        program = "Regular",
    ).apply { this.coach = coach }

    private fun teamOf(name: String, activity: Activity, staff: Coach?, athlete: Athlete): Team {
        val team = Team(name = name, activity = activity)
        if (staff != null) team.coaches.add(staff)
        teamRepository.saveAndFlush(team)
        team.teamAthletes.add(TeamAthlete(TeamAthleteId(team.id!!, athlete.id!!), team, athlete))
        return teamRepository.saveAndFlush(team)
    }

    private fun enrol(name: String, activity: Activity): Athlete {
        val parent = parentRepository.save(
            Parent(
                name = "$name Parent",
                email = "scope-${System.nanoTime()}@test.com",
                relation = ParentRelation.MAE,
                nif = "999999990",
            ),
        )
        val athlete = athleteRepository.save(
            Athlete(
                name = name,
                birthDate = LocalDate.of(2016, 3, 1),
                gender = Gender.M,
                parent = parent,
            ).apply { nif = "111111111" },
        )
        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = SEASON,
            consentCancel = true,
            consentData = true,
        )
        submission.enrollments.add(Enrollment(submission = submission, athlete = athlete, activity = activity))
        submissionRepository.save(submission)
        return athlete
    }

    private companion object {
        const val SEASON = "2026/2027"
    }
}
