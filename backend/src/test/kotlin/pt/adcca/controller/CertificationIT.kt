package pt.adcca.controller

import java.math.BigDecimal
import java.net.URI
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.temporal.ChronoUnit
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.context.bean.override.mockito.MockitoBean
import org.springframework.test.web.servlet.MockMvc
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
import pt.adcca.model.CallUp
import pt.adcca.model.CalledUpPlayer
import pt.adcca.model.Coach
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.GameDetails
import pt.adcca.model.Parent
import pt.adcca.model.ScheduleSlot
import pt.adcca.model.Season
import pt.adcca.model.SessionAttendance
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId
import pt.adcca.model.TeamEvent
import pt.adcca.model.TeamSeasonPlan
import pt.adcca.model.TeamWeekPlan
import pt.adcca.model.UtPlan
import pt.adcca.model.enums.AttendanceStatus
import pt.adcca.model.enums.CourtShare
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.GameStatus
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.HomeAway
import pt.adcca.model.enums.InjuryKind
import pt.adcca.model.enums.ParentRelation
import pt.adcca.model.enums.TeamEventType
import pt.adcca.model.enums.Weekday
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteInjuryRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CallUpRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.DocumentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.GameDetailsRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.SessionAttendanceRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.TeamSeasonPlanRepository
import pt.adcca.repository.TeamWeekPlanRepository
import pt.adcca.repository.UtPlanRepository
import pt.adcca.service.FileSamples
import pt.adcca.service.PermanentDeletionService
import pt.adcca.service.StorageService

/** The Certificação page's data over HTTP: evaluations, dossiers, register, weekly map and frozen files. */
@Suppress("LargeClass")
class CertificationIT : IntegrationTestBase() {

    @Autowired private lateinit var context: WebApplicationContext
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var eventRepository: TeamEventRepository
    @Autowired private lateinit var attendanceRepository: SessionAttendanceRepository
    @Autowired private lateinit var detailsRepository: GameDetailsRepository
    @Autowired private lateinit var injuryRepository: AthleteInjuryRepository
    @Autowired private lateinit var planRepository: UtPlanRepository
    @Autowired private lateinit var weekRepository: TeamWeekPlanRepository
    @Autowired private lateinit var seasonPlanRepository: TeamSeasonPlanRepository
    @Autowired private lateinit var callUpRepository: CallUpRepository
    @Autowired private lateinit var documentRepository: DocumentRepository
    @Autowired private lateinit var permanentDeletion: PermanentDeletionService

    @MockitoBean private lateinit var storageService: StorageService

    private lateinit var mvc: MockMvc
    private val adminJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_ADMIN"))
    private val coachJwt = jwt().authorities(SimpleGrantedAuthority("ROLE_COACH"))

    private lateinit var iniciados: Activity
    private lateinit var team: Team
    private lateinit var ana: Athlete
    private lateinit var rui: Athlete

    @BeforeEach
    fun seed() {
        whenever(storageService.generatePresignedUploadUrl(any(), any(), any(), any()))
            .thenReturn(URI("https://s3.example.com/upload").toURL())
        whenever(storageService.generatePresignedDownloadUrl(any(), any()))
            .thenReturn(URI("https://s3.example.com/download").toURL())
        whenever(storageService.readStart(any(), any())).thenAnswer { FileSamples.headOf(it.getArgument(0)) }
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        seasonRepository.findAll().forEach {
            it.isActive = false
            seasonRepository.save(it)
        }
        seasonRepository.saveAndFlush(
            seasonRepository.findByName(SEASON).orElseGet { Season(name = SEASON) }.apply { isActive = true },
        )
        iniciados = activityRepository.save(activity("Futsal", "Iniciados"))
        ana = enrol("Ana Sousa", iniciados)
        rui = enrol("Rui Dias", iniciados)
        team = teamOf("Iniciados A", iniciados, listOf(ana, rui))
    }

    private fun overview() = mvc.get(BASE) { with(adminJwt) }

    private fun check(part: String, field: String) = "$.teams[0].checks[?(@.part == '$part')].$field"

    private fun rate(team: Team, round: Int, body: String) = mvc.put("$BASE/teams/${team.id}/evaluations/$round") {
        with(adminJwt)
        contentType = MediaType.APPLICATION_JSON
        content = """{"players":[$body]}"""
    }

    @Test
    fun `each round of an evaluation is kept apart, and clearing a player removes it`() {
        rate(team, 1, """{"athleteId":"${ana.id}","commitment":5,"respect":4,"teamwork":4,"autonomy":3,"comment":" Muito empenhada "}""")
            .andExpect {
                status { isOk() }
                jsonPath("$.withPerformance") { value(true) }
                jsonPath("$.players[?(@.name == 'Ana Sousa')].rounds.1.commitment") { value(5) }
                jsonPath("$.players[?(@.name == 'Ana Sousa')].rounds.1.comment") { value("Muito empenhada") }
                jsonPath("$.players[?(@.name == 'Ana Sousa')].rounds.2") { isEmpty() }
                jsonPath("$.players[?(@.name == 'Rui Dias')].rounds.1") { isEmpty() }
            }
        // Sub-15 needs the performance too before the evaluation counts as done.
        overview().andExpect { jsonPath(check("BEHAVIOUR_1", "done")) { value(0) } }
        rate(team, 1, """{"athleteId":"${ana.id}","commitment":5,"respect":4,"teamwork":4,"autonomy":3,"performance":4}""")
        overview().andExpect {
            jsonPath(check("BEHAVIOUR_1", "done")) { value(1) }
            jsonPath(check("BEHAVIOUR_1", "total")) { value(2) }
            jsonPath(check("BEHAVIOUR_2", "done")) { value(0) }
        }

        rate(team, 1, """{"athleteId":"${ana.id}"}""").andExpect {
            jsonPath("$.players[?(@.name == 'Ana Sousa')].rounds.1") { isEmpty() }
        }
    }

    @Test
    fun `an evaluation is refused out of range, in a third round, or for a player of another team`() {
        rate(team, 1, """{"athleteId":"${ana.id}","commitment":6}""").andExpect { status { isBadRequest() } }
        rate(team, 3, """{"athleteId":"${ana.id}","commitment":5}""").andExpect { status { isBadRequest() } }
        val petizes = activityRepository.save(activity("Futsal", "Petizes"))
        val leo = enrol("Leo Pais", petizes)
        rate(team, 1, """{"athleteId":"${leo.id}","commitment":5}""").andExpect { status { isBadRequest() } }

        val young = teamOf("Petizes A", petizes, listOf(leo))
        rate(young, 1, """{"athleteId":"${leo.id}","commitment":5,"performance":5}""").andExpect {
            jsonPath("$.withPerformance") { value(false) }
            jsonPath("$.players[0].rounds.1.commitment") { value(5) }
            jsonPath("$.players[0].rounds.1.performance") { value(null) }
        }
    }

    @Test
    fun `nothing of it is open to a coach`() {
        listOf(
            BASE,
            "$BASE/injuries",
            "$BASE/teams/${team.id}/dossier",
            "$BASE/teams/${team.id}/evaluations",
        ).forEach { path -> mvc.get(path) { with(coachJwt) }.andExpect { status { isForbidden() } } }
    }

    @Test
    fun `the checks count only what was due by now`() {
        val monday = LocalDate.of(2026, 9, 7)
        val planned = event(TeamEventType.TRAINING, monday)
        event(TeamEventType.TRAINING, monday.plusDays(2))
        eventRepository.save(
            TeamEvent(team.id!!, TeamEventType.TRAINING, startsAt = future, endsAt = future.plus(1, ChronoUnit.HOURS)),
        )
        val game = event(TeamEventType.GAME, monday.plusDays(5))
        detailsRepository.save(GameDetails(game.id!!, HomeAway.HOME, "Rivais"))
        val cancelled = event(TeamEventType.GAME, monday.plusDays(6))
        detailsRepository.save(
            GameDetails(cancelled.id!!, HomeAway.HOME, "Outros").apply { status = GameStatus.CANCELLED },
        )
        planRepository.save(UtPlan(eventId = planned.id!!, material = "8 bolas"))
        attendanceRepository.save(SessionAttendance(planned.id!!, ana.id, status = AttendanceStatus.PRESENT))
        callUpRepository.save(CallUp(game.id!!).apply { players = mutableSetOf(CalledUpPlayer(ana.id!!)) })
        weekRepository.save(TeamWeekPlan(team.id!!, monday).apply { objectives = listOf("Pressão alta") })
        weekRepository.save(TeamWeekPlan(team.id!!, monday.plusDays(7)).apply { lastGameNotes = "Boa reação" })
        seasonPlanRepository.save(TeamSeasonPlan(team.id!!).apply { objectives = "Evoluir" })

        overview().andExpect {
            status { isOk() }
            jsonPath("$.season") { value(SEASON) }
            jsonPath("$.teams[0].athletes") { value(2) }
            jsonPath(check("SESSIONS", "done")) { value(1) }
            jsonPath(check("SESSIONS", "total")) { value(2) }
            jsonPath(check("ATTENDANCE", "done")) { value(1) }
            jsonPath(check("WEEKS", "done")) { value(1) }
            jsonPath(check("WEEKS", "total")) { value(1) }
            jsonPath(check("OBJECTIVES", "done")) { value(1) }
            jsonPath(check("BLOCKS", "done")) { value(0) }
            jsonPath(check("CALL_UPS", "done")) { value(1) }
            jsonPath(check("CALL_UPS", "total")) { value(1) }
            jsonPath(check("GAME_EVALUATIONS", "done")) { value(1) }
            jsonPath(check("MATERIALS", "done")) { value(1) }
        }

        mvc.get("$BASE/teams/${team.id}/dossier") { with(adminJwt) }.andExpect {
            status { isOk() }
            jsonPath("$.players[?(@.name == 'Ana Sousa')].percent") { value(100) }
            jsonPath("$.sessions.length()") { value(1) }
            jsonPath("$.sessions[0].plan.material") { value("8 bolas") }
            jsonPath("$.weeks[0].objectives[0]") { value("Pressão alta") }
            jsonPath("$.games.length()") { value(1) }
            jsonPath("$.games[0].called[0]") { value("Ana Sousa") }
            jsonPath("$.games[0].notes") { value("Boa reação") }
        }
        // Another month: the season's own parts stay, its weeks and trainings are left out.
        mvc.get("$BASE/teams/${team.id}/dossier?from=2026-10-01") { with(adminJwt) }.andExpect {
            jsonPath("$.sessions.length()") { value(0) }
            jsonPath("$.weeks.length()") { value(0) }
            jsonPath("$.games.length()") { value(1) }
        }
    }

    @Test
    fun `the weekly map takes the share of the court from the activity, also for a team with its own trainings`() {
        iniciados.schedule = listOf(
            ScheduleSlot(Weekday.MONDAY, "18:00", "19:15", CourtShare.FULL),
            ScheduleSlot(Weekday.WEDNESDAY, "18:00", "19:00"),
        )
        activityRepository.saveAndFlush(iniciados)
        team.schedule = listOf(ScheduleSlot(Weekday.MONDAY, "18:00", "19:15"))
        teamRepository.saveAndFlush(team)

        overview().andExpect {
            jsonPath("$.map[0].needsFullCourt") { value(true) }
            jsonPath("$.map[0].athletes") { value(2) }
            jsonPath("$.map[0].slots.length()") { value(1) }
            jsonPath("$.map[0].slots[0].minutes") { value(75) }
            jsonPath("$.map[0].slots[0].courtShare") { value("FULL") }
        }
    }

    @Test
    fun `the register lists the injuries that began in the season`() {
        val coach = coachRepository.save(Coach(name = "Mister Costa"))
        injuryRepository.save(
            AthleteInjury(ana.id!!, LocalDate.of(2026, 10, 3)).apply {
                kind = InjuryKind.ENTORSE
                notes = "Gelo e repouso"
                endedOn = LocalDate.of(2026, 10, 12)
                createdBy = coach.id
            },
        )
        injuryRepository.save(AthleteInjury(rui.id!!, LocalDate.of(2026, 5, 3)))

        overview().andExpect { jsonPath("$.injuries") { value(1) } }
        mvc.get("$BASE/injuries") { with(adminJwt) }.andExpect {
            jsonPath("$.rows.length()") { value(1) }
            jsonPath("$.rows[0].athlete") { value("Ana Sousa") }
            jsonPath("$.rows[0].level") { value("Iniciados") }
            jsonPath("$.rows[0].kind") { value("ENTORSE") }
            jsonPath("$.rows[0].notes") { value("Gelo e repouso") }
            jsonPath("$.rows[0].returnedOn") { value("2026-10-12") }
            jsonPath("$.rows[0].recordedBy") { value("Mister Costa") }
        }
    }

    @Test
    fun `a new file replaces the old one only once it has arrived`() {
        val first = upload("""{"teamId":"${team.id}","file":"DOSSIER"""")
        confirm(first)
        overview().andExpect { jsonPath("$.teams[0].dossier.documentId") { value(first) } }

        val second = upload("""{"teamId":"${team.id}","file":"DOSSIER"""")
        overview().andExpect { jsonPath("$.teams[0].dossier.documentId") { value(first) } }
        val oldKey = documentRepository.findById(UUID.fromString(first)).get().s3Key
        confirm(second)
        overview().andExpect { jsonPath("$.teams[0].dossier.documentId") { value(second) } }
        verify(storageService).deleteObject(oldKey)
        assertEquals(1, documentRepository.findByEntityTypeAndEntityId(EntityType.CERTIFICATION, team.id!!).size)
    }

    @Test
    fun `the map is finished once the completed one is in, and unfinished again when it is redrawn`() {
        confirm(upload("""{"season":"$SEASON","file":"WEEK_MAP""""))
        overview().andExpect { jsonPath("$.weekMapFinished") { value(false) } }
        confirm(upload("""{"season":"$SEASON","file":"WEEK_MAP_DONE"""", type = "image/jpeg"))
        overview().andExpect { jsonPath("$.weekMapFinished") { value(true) } }
        confirm(upload("""{"season":"$SEASON","file":"WEEK_MAP""""))
        overview().andExpect { jsonPath("$.weekMapFinished") { value(false) } }
    }

    @Test
    fun `the generated files are PDFs`() {
        requestUpload("""{"teamId":"${team.id}","file":"DOSSIER"""", "image/png").andExpect { status { isBadRequest() } }
        requestUpload("""{"file":"DOSSIER"""", "application/pdf").andExpect { status { isNotFound() } }
    }

    @Test
    fun `erasing an athlete takes the evaluations and the frozen files that name them`() {
        rate(team, 1, """{"athleteId":"${ana.id}","commitment":5}""")
        confirm(upload("""{"teamId":"${team.id}","file":"DOSSIER""""))
        confirm(upload("""{"season":"$SEASON","file":"INJURIES""""))
        confirm(upload("""{"season":"$SEASON","file":"WEEK_MAP""""))
        ana.deletedAt = Instant.now()
        athleteRepository.saveAndFlush(ana)

        permanentDeletion.deleteAthlete(ana.id!!)

        overview().andExpect {
            jsonPath("$.teams[0].dossier") { value(null) }
            jsonPath("$.injuryRegister") { value(null) }
            jsonPath("$.weekMap.documentId") { exists() }
        }
        mvc.get("$BASE/teams/${team.id}/evaluations") { with(adminJwt) }.andExpect {
            jsonPath("$.players[*].rounds.1") { isEmpty() }
        }
    }

    private fun requestUpload(start: String, type: String) = mvc.post("$BASE/files/upload-url") {
        with(adminJwt)
        contentType = MediaType.APPLICATION_JSON
        content = """$start,"fileName":"ficheiro","contentType":"$type","fileSize":1000}"""
    }

    private fun upload(start: String, type: String = "application/pdf"): String {
        val body = requestUpload(start, type).andExpect { status { isOk() } }.andReturn().response.contentAsString
        return Regex("\"documentId\":\"([^\"]+)").find(body)!!.groupValues[1]
    }

    private fun confirm(documentId: String) =
        mvc.post("$BASE/files/$documentId/confirm") { with(adminJwt) }.andExpect { status { isOk() } }

    private val future: Instant = Instant.now().plus(30, ChronoUnit.DAYS)

    private fun event(type: TeamEventType, day: LocalDate): TeamEvent {
        val start = day.atTime(18, 0).atZone(ZoneId.of("Europe/Lisbon")).toInstant()
        return eventRepository.save(TeamEvent(team.id!!, type, startsAt = start, endsAt = start.plus(1, ChronoUnit.HOURS)))
    }

    private fun activity(sport: String, level: String) = Activity(
        sport = sport,
        level = level,
        season = SEASON,
        price = BigDecimal("30.00"),
        location = "Pavilhão",
        program = "Regular",
    )

    private fun teamOf(name: String, activity: Activity, athletes: List<Athlete>): Team {
        val newTeam = Team(name = name, activity = activity)
        teamRepository.saveAndFlush(newTeam)
        athletes.forEach { newTeam.teamAthletes.add(TeamAthlete(TeamAthleteId(newTeam.id!!, it.id!!), newTeam, it)) }
        return teamRepository.saveAndFlush(newTeam)
    }

    private fun enrol(name: String, activity: Activity): Athlete {
        val parent = parentRepository.save(
            Parent(name = "$name Parent", email = "club-${System.nanoTime()}@test.com", relation = ParentRelation.MAE, nif = "999999990"),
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
        const val BASE = "/api/v1/admin/certification"
    }
}
