package pt.adcca.security

import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.request.RequestPostProcessor
import pt.adcca.TeamTestSupport
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Coach
import pt.adcca.model.CoachChild
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId
import pt.adcca.repository.CoachChildRepository
import pt.adcca.repository.EnrollmentRepository

/**
 * The read routes the coach panel shares with admins return only the activities of the teams the
 * coach is on the staff of this season, those teams' athletes and their parents, without government
 * ids or documents.
 */
class CoachScopeIT : TeamTestSupport() {

    @Autowired private lateinit var enrollmentRepository: EnrollmentRepository
    @Autowired private lateinit var coachChildRepository: CoachChildRepository

    private lateinit var ownActivity: Activity
    private lateinit var otherActivity: Activity
    private lateinit var ownAthlete: Athlete
    private lateinit var otherAthlete: Athlete
    private lateinit var coach: Coach

    @BeforeEach
    fun seed() {
        seasonRepository.saveAndFlush(Season(name = SEASON, isActive = true))
        coach = coachRepository.save(Coach(name = "Scoped Coach").apply { cognitoSub = "scoped-coach-sub" })
        ownActivity = activityRepository.save(activity("PETIZES").also { it.coach = coach })
        otherActivity = activity("PETIZES", sport = "Xadrez")
        ownAthlete = withNif(enrol("Own Athlete", ownActivity))
        otherAthlete = withNif(enrol("Other Athlete", otherActivity))
        teamOf("Own Team", ownActivity, coach, ownAthlete)
    }

    private fun withNif(athlete: Athlete): Athlete = athleteRepository.save(athlete.apply { nif = "111111111" })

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
            with(adminJwt)
            header("X-Panel", "coach")
        }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].name") { value("Own Athlete") }
        }
    }

    @Test
    fun `the same admin still sees everyone in the admin panel`() {
        mvc.get("/api/v1/admin/athletes") { with(adminJwt) }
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
    fun `the coach's-child discount shows for the admin, never for a coach`() {
        fun expectDiscount(reader: RequestPostProcessor, shown: Boolean) {
            val parentId = ownAthlete.parent.id
            mvc.get("/api/v1/admin/parents/$parentId") { with(reader) }
                .andExpect { jsonPath("$.isCoachChild") { value(shown) } }
            mvc.get("/api/v1/admin/parents") { with(reader) }
                .andExpect { jsonPath("$[?(@.id == '$parentId')].isCoachChild") { value(shown) } }
            mvc.get("/api/v1/admin/athletes/${ownAthlete.id}") { with(reader) }
                .andExpect { jsonPath("$.enrollmentHistory[0].isCoachChild") { value(shown) } }
        }
        expectDiscount(adminJwt, false)

        coachChildRepository.saveAndFlush(CoachChild(coach = coach, athlete = ownAthlete))

        expectDiscount(adminJwt, true)
        expectDiscount(coachJwt, false)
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
        val shared = activity("INICIADOS")
        val sibling = enrol("Sibling Athlete", shared)
        val mine = enrol("Teammate", shared)
        val teamA = teamOf("Iniciados A", shared, staffCoach, mine)
        val teamB = teamOf("Iniciados B", shared, null, sibling)
        val volley = activity("SUB14", sport = "Voleibol")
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
        val shared = activity("JUVENIS")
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
        val old = activity("PETIZES", season = "2025/2026")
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
        mvc.get("/api/v1/admin/athletes") { with(adminJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(2) }
        }
        mvc.get("/api/v1/admin/athletes/${otherAthlete.id}") { with(adminJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.nif") { value("111111111") }
        }
    }
}
