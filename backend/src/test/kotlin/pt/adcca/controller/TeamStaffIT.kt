package pt.adcca.controller

import java.math.BigDecimal
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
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
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import org.springframework.test.web.servlet.setup.DefaultMockMvcBuilder
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.web.context.WebApplicationContext
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Coach
import pt.adcca.model.CoachKind
import pt.adcca.model.CoachStaffRole
import pt.adcca.model.CoachStaffRoleId
import pt.adcca.model.enums.StaffFunction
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
import pt.adcca.repository.CoachStaffRoleRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.TeamStaffFunctionRepository
import pt.adcca.service.TeamService

/** A team's technical staff, and a player's number and position, as a coach on that team. */
class TeamStaffIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var functionRepository: TeamStaffFunctionRepository
    @Autowired private lateinit var roleRepository: CoachStaffRoleRepository
    @Autowired private lateinit var teamService: TeamService

    private lateinit var mvc: MockMvc
    private lateinit var team: Team
    private lateinit var me: Coach
    private lateinit var colleague: Coach
    private lateinit var outsider: Coach
    private lateinit var otherTeam: Team
    private lateinit var ana: Athlete
    private lateinit var rui: Athlete

    private val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))

    /** Coach accounts on a team are the direção's call: these requests run as an admin who coaches. */
    private val adminJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"), SimpleGrantedAuthority("ROLE_ADMIN"))

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        seasonRepository.saveAndFlush(Season(name = SEASON).apply { isActive = true })
        me = coachRepository.save(Coach(name = "Staff Me").apply { cognitoSub = "team-staff-sub" })
        colleague = coachRepository.save(Coach(name = "Staff Colleague"))
        outsider = coachRepository.save(Coach(name = "Staff Outsider"))
        val activity = activityRepository.save(activity("INICIADOS"))
        ana = enrol("Ana", activity)
        rui = enrol("Rui", activity)
        team = teamOf("Iniciados A", activity, me, ana, rui)
        otherTeam = teamOf("Iniciados B", activityRepository.save(activity("JUVENIS")), colleague)
    }

    @Test
    fun `an admin adds an existing coach with two functions and sees them listed`() {
        post(
            staff(),
            """{"coachId":"${colleague.id}","functions":[{"function":"TREINADOR_ADJUNTO"},{"function":"OUTRO","label":"Scout"}]}""",
        ).andExpect {
            status { isOk() }
            jsonPath("$[?(@.name=='Staff Colleague')].functions.length()") { value(2) }
            jsonPath("$[?(@.name=='Staff Colleague')].functions[1].label") { value("Scout") }
        }
    }

    @Test
    fun `adding someone needs a function and OUTRO needs a label`() {
        post(staff(), """{"coachId":"${colleague.id}","functions":[]}""").andExpect { status { isBadRequest() } }
        post(staff(), """{"coachId":"${colleague.id}","functions":[{"function":"OUTRO"}]}""")
            .andExpect { status { isBadRequest() } }
    }

    @Test
    fun `adding someone already on the team is a conflict`() {
        post(staff(), """{"coachId":"${me.id}","functions":[{"function":"DELEGADO"}]}""")
            .andExpect { status { isConflict() } }
    }

    @Test
    fun `a coach creates a staff person without a login`() {
        post(
            "${staff()}/new-person",
            """{"fullName":"Rita Gomes","phone":"912345678","functions":[{"function":"FISIOTERAPEUTA"}]}""",
        ).andExpect {
            status { isOk() }
            jsonPath("$[?(@.name=='Rita Gomes')].kind") { value("STAFF") }
        }
    }

    @Test
    fun `a staff person can only be given a function that is one of their roles`() {
        val physio = coachRepository.save(Coach(name = "Rita Fisio", kind = CoachKind.STAFF))
        roleRepository.save(CoachStaffRole(CoachStaffRoleId(physio.id!!, StaffFunction.FISIOTERAPEUTA)))

        post(staff(), """{"coachId":"${physio.id}","functions":[{"function":"TREINADOR_ADJUNTO"}]}""")
            .andExpect { status { isBadRequest() } }
        post(staff(), """{"coachId":"${physio.id}","functions":[{"function":"FISIOTERAPEUTA"}]}""")
            .andExpect {
                status { isOk() }
                jsonPath("$[?(@.name=='Rita Fisio')].roles[0].function") { value("FISIOTERAPEUTA") }
            }
        mvc.put("${staff()}/${physio.id}/functions") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"functions":[{"function":"DELEGADO"}]}"""
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `candidates carry the roles of staff people`() {
        val nurse = coachRepository.save(Coach(name = "Staff Enfermeira", kind = CoachKind.STAFF))
        roleRepository.save(CoachStaffRole(CoachStaffRoleId(nurse.id!!, StaffFunction.ENFERMEIRO)))

        mvc.get("${staff()}/candidates?q=enfermeira") { with(coachJwt) }.andExpect {
            jsonPath("$[0].roles[0].function") { value("ENFERMEIRO") }
        }
    }

    @Test
    fun `a new staff person created by a coach takes the given functions as their roles`() {
        post(
            "${staff()}/new-person",
            """{"fullName":"Rita Gomes","functions":[{"function":"FISIOTERAPEUTA"}]}""",
        ).andExpect { status { isOk() } }
        post(
            "${staff()}/new-person",
            """{"fullName":"Rui Mau","functions":[{"function":"ANALISTA"}]}""",
        ).andExpect { status { isBadRequest() } }

        val rita = coachRepository.findAll().first { it.name == "Rita Gomes" }
        assertEquals(listOf(StaffFunction.FISIOTERAPEUTA), roleRepository.findByIdCoachId(rita.id!!).map { it.id.role })
    }

    @Test
    fun `an admin cannot take away a role a team still uses, and is told which teams`() {
        post(
            "${staff()}/new-person",
            """{"fullName":"Rita Gomes","functions":[{"function":"FISIOTERAPEUTA"},{"function":"DELEGADO"}]}""",
        )
        val rita = coachRepository.findAll().first { it.name == "Rita Gomes" }

        mvc.put("/api/v1/admin/coaches/${rita.id}") {
            with(jwt().authorities(SimpleGrantedAuthority("ROLE_ADMIN")))
            contentType = MediaType.APPLICATION_JSON
            content = """{"fullName":"Rita Gomes","staffRoles":[{"function":"DELEGADO"}]}"""
        }.andExpect {
            status { isConflict() }
            jsonPath("$.detail") { value(org.hamcrest.Matchers.containsString("Iniciados A")) }
        }

        mvc.put("/api/v1/admin/coaches/${rita.id}") {
            with(jwt().authorities(SimpleGrantedAuthority("ROLE_ADMIN")))
            contentType = MediaType.APPLICATION_JSON
            content = """{"fullName":"Rita Gomes","staffRoles":[{"function":"FISIOTERAPEUTA"},{"function":"DELEGADO"},{"function":"ENFERMEIRO"}]}"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.staffRoles.length()") { value(3) }
        }
    }

    @Test
    fun `an admin sees the teams of a person in a season with what they do there`() {
        functionRepository.save(
            pt.adcca.model.TeamStaffFunction(
                pt.adcca.model.TeamStaffFunctionId(otherTeam.id!!, colleague.id!!, StaffFunction.TREINADOR_GR),
            ),
        )
        val admin = jwt().authorities(SimpleGrantedAuthority("ROLE_ADMIN"))

        mvc.get("/api/v1/admin/coaches/${colleague.id}/teams?season=$SEASON") { with(admin) }.andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].name") { value("Iniciados B") }
            jsonPath("$[0].level") { value("JUVENIS") }
            jsonPath("$[0].functions[0].function") { value("TREINADOR_GR") }
        }
        mvc.get("/api/v1/admin/coaches/${colleague.id}/teams?season=2001/2002") { with(admin) }.andExpect {
            jsonPath("$.length()") { value(0) }
        }
        mvc.get("/api/v1/admin/coaches/${java.util.UUID.randomUUID()}/teams") { with(admin) }
            .andExpect { status { isNotFound() } }
        mvc.get("/api/v1/admin/coaches/${colleague.id}/teams") { with(coachJwt) }
            .andExpect { status { isForbidden() } }
        mvc.get("/api/v1/admin/coaches/${colleague.id}/teams").andExpect { status { isUnauthorized() } }
    }

    @Test
    fun `functions are replaced and a person can hold several`() {
        post(staff(), """{"coachId":"${colleague.id}","functions":[{"function":"DELEGADO"}]}""")
        mvc.put("${staff()}/${colleague.id}/functions") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"functions":[{"function":"TREINADOR_GR"},{"function":"ANALISTA"}]}"""
        }.andExpect {
            status { isOk() }
            jsonPath("$[?(@.name=='Staff Colleague')].functions[0].function") { value("TREINADOR_GR") }
            jsonPath("$[?(@.name=='Staff Colleague')].functions[1].function") { value("ANALISTA") }
        }
    }

    @Test
    fun `candidates exclude people already on the team`() {
        mvc.get("${staff()}/candidates?q=staff") { with(adminJwt) }.andExpect {
            status { isOk() }
            jsonPath("$[?(@.name=='Staff Me')]") { isEmpty() }
            jsonPath("$[?(@.name=='Staff Outsider')]") { isNotEmpty() }
        }
    }

    @Test
    fun `an admin removes a colleague but never themselves`() {
        post(staff(), """{"coachId":"${colleague.id}","functions":[{"function":"DELEGADO"}]}""")
        mvc.delete("${staff()}/${colleague.id}") { with(adminJwt) }.andExpect {
            status { isOk() }
            jsonPath("$[?(@.name=='Staff Colleague')]") { isEmpty() }
        }
        mvc.delete("${staff()}/${me.id}") { with(coachJwt) }.andExpect { status { isBadRequest() } }
        assertEquals(0, functionRepository.findByIdTeamIdAndIdCoachId(team.id!!, colleague.id!!).size)
    }

    @Test
    fun `only an admin adds or removes a coach account on a team`() {
        val account = coachRepository.save(Coach(name = "Staff Login Account"))
        val body = """{"coachId":"${account.id}","functions":[{"function":"TREINADOR_ADJUNTO"}]}"""

        mvc.post(staff()) {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = body
        }.andExpect { status { isForbidden() } }
        mvc.get("${staff()}/candidates?q=login") { with(coachJwt) }.andExpect {
            jsonPath("$[?(@.name=='Staff Login Account')]") { isEmpty() }
        }

        post(staff(), body).andExpect { status { isOk() } }
        mvc.delete("${staff()}/${account.id}") { with(coachJwt) }.andExpect { status { isForbidden() } }
    }

    @Test
    fun `another team's staff is refused`() {
        mvc.get("/api/v1/admin/coaches/my-teams/${otherTeam.id}/staff") { with(coachJwt) }
            .andExpect { status { isForbidden() } }
        post("/api/v1/admin/coaches/my-teams/${otherTeam.id}/staff", """{"coachId":"${outsider.id}","functions":[{"function":"DELEGADO"}]}""")
            .andExpect { status { isForbidden() } }
    }

    @Test
    fun `an admin changing the team's coaches keeps the functions of those who stay`() {
        post(staff(), """{"coachId":"${colleague.id}","functions":[{"function":"TREINADOR_GR"}]}""")

        teamService.assignCoaches(team.id!!, listOf(me.id!!, colleague.id!!, outsider.id!!))

        val kept = functionRepository.findByIdTeamIdAndIdCoachId(team.id!!, colleague.id!!)
        assertEquals(listOf("TREINADOR_GR"), kept.map { it.id.function.name })
        val added = functionRepository.findByIdTeamIdAndIdCoachId(team.id!!, outsider.id!!)
        assertEquals(listOf("TREINADOR_ADJUNTO"), added.map { it.id.function.name })
    }

    @Test
    fun `a coach sets a player's number and position`() {
        mvc.put("/api/v1/admin/coaches/my-teams/${team.id}/squad/${ana.id}") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"jerseyNumber":10,"position":"PIVOT"}"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.jerseyNumber") { value(10) }
            jsonPath("$.position") { value("PIVOT") }
        }
    }

    @Test
    fun `a number already used on the team is refused and out of range is invalid`() {
        val path = "/api/v1/admin/coaches/my-teams/${team.id}/squad"
        mvc.put("$path/${ana.id}") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"jerseyNumber":10}"""
        }
        mvc.put("$path/${rui.id}") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"jerseyNumber":10}"""
        }.andExpect { status { isConflict() } }
        mvc.put("$path/${rui.id}") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"jerseyNumber":100}"""
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a coach cannot edit a player of another team`() {
        mvc.put("/api/v1/admin/coaches/my-teams/${otherTeam.id}/squad/${ana.id}") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"jerseyNumber":4}"""
        }.andExpect { status { isForbidden() } }
    }

    private fun staff() = "/api/v1/admin/coaches/my-teams/${team.id}/staff"

    private fun post(path: String, body: String) = mvc.post(path) {
        with(adminJwt)
        contentType = MediaType.APPLICATION_JSON
        content = body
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

    private fun enrol(name: String, activity: Activity): Athlete {
        val parent = parentRepository.save(
            Parent(
                name = "$name Parent",
                email = "staff-${System.nanoTime()}@test.com",
                relation = ParentRelation.MAE,
                nif = "999999990",
                address = "Rua A",
            ),
        )
        val athlete = athleteRepository.save(
            Athlete(name = name, birthDate = LocalDate.of(2013, 3, 1), gender = Gender.M, parent = parent),
        )
        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = SEASON,
            consentCancel = true,
            consentData = true,
        )
        submission.enrollments.add(
            Enrollment(submission = submission, athlete = athlete, activity = activity, status = EnrollmentStatus.ACTIVE),
        )
        submissionRepository.save(submission)
        return athlete
    }

    private companion object {
        const val SEASON = "2026/2027"
    }
}
