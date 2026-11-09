package pt.adcca.controller

import java.math.BigDecimal
import java.net.URI
import java.time.LocalDate
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.whenever
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.context.bean.override.mockito.MockitoBean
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
import pt.adcca.model.Document
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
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
import pt.adcca.repository.DocumentRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.service.InjuryService
import pt.adcca.service.StorageService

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
    @Autowired private lateinit var documentRepository: DocumentRepository
    @Autowired private lateinit var injuryService: InjuryService
    @MockitoBean private lateinit var storageService: StorageService

    private lateinit var mvc: MockMvc
    private lateinit var team: Team
    private lateinit var ana: Athlete
    private lateinit var stranger: Athlete

    private val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))
    private val adminJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_ADMIN"))

    @BeforeEach
    fun seed() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        whenever(storageService.generatePresignedDownloadUrl(any(), any()))
            .thenReturn(URI("https://files.test/alta.pdf").toURL())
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
    fun `a volleyball injury keeps its own terms and the set it happened in`() {
        start(
            """{"action":"SPIKE_LANDING","occurredIn":"GAME","matchSet":3,"modifications":["NO_BLOCK_SPIKE","NO_DIVING"]}""",
        ).andExpect {
            status { isCreated() }
            jsonPath("$.action") { value("SPIKE_LANDING") }
            jsonPath("$.matchSet") { value(3) }
            jsonPath("$.modifications[0]") { value("NO_BLOCK_SPIKE") }
        }
    }

    @Test
    fun `a game set outside one to five is refused`() {
        start("""{"occurredIn":"GAME","matchSet":6}""").andExpect { status { isBadRequest() } }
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

    private fun withdrawConsent() = submissionRepository.findByAthleteId(ana.id!!).forEach {
        it.consentPhysical = false
        submissionRepository.saveAndFlush(it)
    }

    private fun send(path: String, body: String): ResultActionsDsl = mvc.post(path) {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    private fun moveTo(id: String, stage: Int) = send("${url()}/$id/stage", """{"stage":$stage}""")

    private fun end(id: String, body: String = """"kind":"ENTORSE"""") = mvc.put("${url()}/$id") {
        with(coachJwt)
        contentType = MediaType.APPLICATION_JSON
        content = """{"endedOn":"${LocalDate.now()}",$body}"""
    }

    private fun concussion() = idOf(start("""{"kind":"CONCUSSAO"}""").andExpect { status { isCreated() } })

    /** A confirmed upload of the clearance, then the record of who gave it. */
    private fun clear(id: String, role: String = "DOCTOR"): ResultActionsDsl {
        val file = documentRepository.saveAndFlush(
            Document(
                entityType = EntityType.INJURY,
                entityId = UUID.fromString(id),
                docType = DocumentType.MEDICAL_CLEARANCE,
                fileName = "alta.pdf",
                contentType = "application/pdf",
                fileSize = 10,
                s3Key = "injury/$id/${UUID.randomUUID()}.pdf",
                status = DocumentStatus.ACTIVE,
            ),
        )
        return mvc.put("${url()}/$id/clearance") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"name":"Dra. Reis","role":"$role","date":"${LocalDate.now()}","documentId":"${file.id}"}"""
        }
    }

    private fun blockedFromGames() = injuryService.blockedFromGames(listOf(ana.id!!)).isNotEmpty()

    @Test
    fun `the stages are moved either way, with their history, and only stage 7 allows a call-up`() {
        val id = idOf(start("""{"kind":"ENTORSE","bodyPart":"TORNOZELO","mechanism":"NON_CONTACT"}"""))
        assertTrue(blockedFromGames())
        moveTo(id, 6).andExpect { jsonPath("$.stage") { value(6) } }
        assertTrue(blockedFromGames())
        moveTo(id, 7).andExpect { status { isOk() } }
        assertFalse(blockedFromGames())
        moveTo(id, 5).andExpect {
            jsonPath("$.history.length()") { value(4) }
            jsonPath("$.history[3].stage") { value(5) }
            jsonPath("$.history[3].changedBy") { value("Injury Me") }
            jsonPath("$.bodyPart") { value("TORNOZELO") }
        }
        assertTrue(blockedFromGames())
        moveTo(id, 8).andExpect { status { isBadRequest() } }
    }

    @Test
    fun `an open injury stops an athlete starting a session only until they are back with the group`() {
        val id = idOf(start())
        moveTo(id, 4)
        assertEquals(setOf(ana.id), injuryService.outOfTraining(listOf(ana.id!!)))
        moveTo(id, 5)
        assertEquals(emptySet<UUID>(), injuryService.outOfTraining(listOf(ana.id!!)))
    }

    @Test
    fun `an ended injury has no stage to move, and days lost and severity are worked out`() {
        val started = LocalDate.now().minusDays(10)
        val id = idOf(start("""{"startedOn":"$started"}"""))
        mvc.get(url()) { with(coachJwt) }.andExpect {
            jsonPath("$[0].daysLost") { value(10) }
            jsonPath("$[0].severity") { value("MODERATE") }
        }
        end(id)
        moveTo(id, 3).andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a gate test keeps both sides and gives the symmetry`() {
        val id = idOf(start())
        send("${url()}/$id/gate-tests", """{"test":"SINGLE_HOP","injuredSide":118,"healthySide":142}""").andExpect {
            jsonPath("$.gateTests[0].symmetryPercent") { value(83) }
        }
        send("${url()}/$id/gate-tests", """{"test":"SINGLE_HOP","injuredSide":118}""")
            .andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a concussion stops before the contact stages until a doctor clears it`() {
        val id = concussion()
        moveTo(id, 3).andExpect { status { isOk() } }
        moveTo(id, 4).andExpect { status { isBadRequest() } }
        moveTo(id, 7).andExpect { status { isBadRequest() } }
        clear(id, role = "PHYSIO").andExpect { jsonPath("$.needsClearance") { value(true) } }
        moveTo(id, 4).andExpect { status { isBadRequest() } }

        clear(id).andExpect {
            jsonPath("$.needsClearance") { value(false) }
            jsonPath("$.clearance.name") { value("Dra. Reis") }
            jsonPath("$.clearance.fileUrl") { isString() }
        }
        moveTo(id, 7).andExpect { status { isOk() } }
        assertFalse(blockedFromGames())
    }

    @Test
    fun `an uncleared concussion cannot be ended, deleted or relabelled`() {
        val id = concussion()
        end(id, """"kind":"CONCUSSAO"""").andExpect { status { isBadRequest() } }
        mvc.delete("${url()}/$id") { with(coachJwt) }.andExpect { status { isBadRequest() } }
        mvc.put("${url()}/$id") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"kind":"ENTORSE"}"""
        }.andExpect { status { isBadRequest() } }
        mvc.put("${url()}/$id") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = "{}"
        }.andExpect { status { isBadRequest() } }
        assertTrue(blockedFromGames())
    }

    @Test
    fun `calling an injury a concussion later sends the player back behind the gate`() {
        val id = idOf(start("""{"kind":"CONTUSAO"}"""))
        moveTo(id, 7)
        mvc.put("${url()}/$id") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"kind":"CONCUSSAO"}"""
        }.andExpect {
            jsonPath("$.stage") { value(3) }
            jsonPath("$.needsClearance") { value(true) }
        }
        assertTrue(blockedFromGames())
    }

    @Test
    fun `a clearance needs a file that belongs to the injury`() {
        val id = concussion()
        mvc.put("${url()}/$id/clearance") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"name":"Dra. Reis","role":"DOCTOR","date":"${LocalDate.now()}","documentId":"${UUID.randomUUID()}"}"""
        }.andExpect { status { isBadRequest() } }
        mvc.put("${url()}/$id/clearance") {
            with(coachJwt)
            contentType = MediaType.APPLICATION_JSON
            content = """{"role":"DOCTOR"}"""
        }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `deleting an injury removes its clearance file`() {
        val id = idOf(start())
        clear(id)
        val before = documentRepository.findByEntityTypeAndEntityId(EntityType.INJURY, UUID.fromString(id))
        assertEquals(1, before.size)
        mvc.delete("${url()}/$id") { with(coachJwt) }.andExpect { status { isNoContent() } }
        assertEquals(0, documentRepository.findByEntityTypeAndEntityId(EntityType.INJURY, UUID.fromString(id)).size)
    }

    @Test
    fun `without consent an injury is a date and a flag, with no stage to move`() {
        withdrawConsent()
        val id = idOf(start("""{"description":"Joelho","kind":"ENTORSE","notes":"Nota"}""").andExpect {
            status { isCreated() }
            jsonPath("$.description") { doesNotExist() }
            jsonPath("$.kind") { doesNotExist() }
            jsonPath("$.stage") { doesNotExist() }
        })
        val open = injuryRepository.findByAthleteIdAndEndedOnIsNull(ana.id!!).single()
        assertEquals(null, open.description)
        assertEquals(null, open.kind)
        moveTo(id, 3).andExpect { status { isBadRequest() } }
        assertTrue(blockedFromGames())
        mvc.get("/api/v1/admin/coaches/my-teams/${team.id}/squad") { with(coachJwt) }.andExpect {
            jsonPath("$[0].physicalConsent") { value(false) }
            jsonPath("$[0].injury.stage") { doesNotExist() }
            jsonPath("$[0].injury.description") { doesNotExist() }
        }
        end(id, """"kind":null""").andExpect { jsonPath("$.open") { value(false) } }
    }

    @Test
    fun `losing consent keeps a concussion's gate, and a clearance can still be recorded`() {
        val id = concussion()
        withdrawConsent()
        end(id, """"kind":null""").andExpect { status { isBadRequest() } }
        mvc.get(url()) { with(coachJwt) }.andExpect {
            jsonPath("$[0].kind") { doesNotExist() }
            jsonPath("$[0].needsClearance") { value(true) }
        }
        clear(id).andExpect { jsonPath("$.needsClearance") { value(false) } }
        end(id, """"kind":null""").andExpect { jsonPath("$.open") { value(false) } }
    }

    @Test
    fun `an open injury shows on the squad of every team the athlete plays in`() {
        start().andExpect { status { isCreated() } }
        mvc.get("/api/v1/admin/coaches/my-teams/${team.id}/squad") { with(coachJwt) }.andExpect {
            jsonPath("$[0].injury.stage") { value(0) }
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
