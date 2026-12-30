package pt.adcca.service.athleteactivities

import com.fasterxml.jackson.module.kotlin.jacksonObjectMapper
import java.math.BigDecimal
import java.time.LocalDate
import java.time.YearMonth
import java.util.UUID
import org.assertj.core.api.Assertions.assertThat
import org.hamcrest.Matchers.contains
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.eq
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.verifyNoInteractions
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.context.bean.override.mockito.MockitoBean
import org.springframework.test.web.servlet.MockHttpServletRequestDsl
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
import pt.adcca.controller.dto.AddAthleteActivityRequest
import pt.adcca.controller.dto.ChangeAthleteActivityRequest
import pt.adcca.controller.dto.InvoiceAdjustment
import pt.adcca.controller.dto.InvoiceAdjustmentAction
import pt.adcca.controller.dto.RemoveAthleteActivityRequest
import pt.adcca.model.Activity
import pt.adcca.model.ArchivedReason
import pt.adcca.model.Athlete
import pt.adcca.model.AthleteEventType
import pt.adcca.model.ConsentSource
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentOrigin
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.model.enums.PlayerPosition
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamAthleteRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.service.AthleteEventService
import pt.adcca.service.CancelledInvoice
import pt.adcca.service.EmailService
import pt.adcca.service.EnrollmentCancellationService
import pt.adcca.service.InvoiceGenerationService

/** The club adds, changes and removes an athlete's activities, from the athlete's page. */
class AthleteActivitiesIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired private lateinit var enrollmentRepository: EnrollmentRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var teamAthleteRepository: TeamAthleteRepository
    @Autowired private lateinit var invoiceRepository: InvoiceRepository
    @Autowired private lateinit var invoiceGenerationService: InvoiceGenerationService
    @Autowired private lateinit var cancellationService: EnrollmentCancellationService
    @Autowired private lateinit var athleteEventService: AthleteEventService

    @MockitoBean private lateinit var emailService: EmailService

    private val objectMapper = jacksonObjectMapper()
    private lateinit var athlete: Athlete
    private lateinit var infantis: Activity
    private lateinit var iniciados: Activity
    private lateinit var volleyball: Activity

    @BeforeEach
    fun setUp() {
        seasonRepository.saveAndFlush(Season(name = SEASON, isActive = true))
        seasonRepository.saveAndFlush(Season(name = NEXT_SEASON))
        seasonRepository.saveAndFlush(Season(name = "2025/2026"))
        athlete = athlete()
        infantis = activity("Futsal", "Infantis", listOf(2015, 2016), price = "25.00")
        iniciados = activity("Futsal", "Iniciados", listOf(2013, 2014), price = "30.00")
        volleyball = activity("Voleibol", "Infantis", listOf(2015), price = "20.00")
    }

    // --- What the page shows ---

    @Test
    fun `the list has the current and later seasons' activities, each with its teams`() {
        val futsal = enroll(infantis)
        enroll(volleyball, EnrollmentStatus.WAITLISTED)
        enroll(activity("Futsal", "Iniciados", listOf(2015), season = NEXT_SEASON))
        enroll(activity("Futsal", "Benjamins", listOf(2015), season = "2025/2026"))
        enroll(activity("Xadrez", "Todos", listOf(2015)), EnrollmentStatus.CANCELLED)
        seat(team("Infantis A", infantis), jersey = 7, position = PlayerPosition.PIVOT)
        seat(team("Iniciados", iniciados))

        get("").andExpect {
            status { isOk() }
            jsonPath("$.seasons", contains(SEASON, NEXT_SEASON))
            jsonPath("$.consentsOnFile") { value(true) }
            jsonPath("$.activities.length()") { value(3) }
            jsonPath("$.activities[0].enrollmentId") { value(futsal.id.toString()) }
            jsonPath("$.activities[0].status") { value("ACTIVE") }
            jsonPath("$.activities[0].teams[0].name") { value("Infantis A") }
            jsonPath("$.activities[0].teams[0].jerseyNumber") { value(7) }
            jsonPath("$.activities[0].teams[0].position") { value("PIVOT") }
            jsonPath("$.activities[0].teams[0].playsUp") { value(false) }
            jsonPath("$.activities[0].teams[1].name") { value("Iniciados") }
            jsonPath("$.activities[0].teams[1].playsUp") { value(true) }
            jsonPath("$.activities[1].status") { value("WAITLISTED") }
            jsonPath("$.activities[2].season") { value(NEXT_SEASON) }
        }
    }

    @Test
    fun `a swap waiting for a place shows on both activities`() {
        val futsal = enroll(infantis)
        val waiting = enroll(volleyball, EnrollmentStatus.WAITLISTED)
        replace(futsal, by = waiting)

        get("").andExpect {
            jsonPath("$.activities[0].waitingFor.sport") { value("Voleibol") }
            jsonPath("$.activities[1].replaces[0].enrollmentId") { value(futsal.id.toString()) }
        }
    }

    @Test
    fun `the choices are what the athlete's age allows, with their places and teams`() {
        enroll(infantis)
        activity("Futsal", "Traquinas", listOf(2018, 2019))
        fill(volleyball, places = 1, waitlist = true)
        val chess = activity("Xadrez", "Todos", listOf(2015))
        fill(chess, places = 1, waitlist = false)
        val own = team("Infantis", infantis)
        val olderTeam = team("Iniciados A", iniciados)
        team("Traquinas", activity("Futsal", "Petizes", listOf(2018)))

        get("/choices?season=$SEASON").andExpect {
            status { isOk() }
            jsonPath("$.activities[*].level", contains("Infantis", "Iniciados", "Infantis", "Todos"))
            jsonPath("$.activities[*].places", contains("ALLOW", "ALLOW", "WAITLIST", "BLOCK"))
            jsonPath("$.activities[*].enrolled", contains(true, false, false, false))
            jsonPath("$.activities[*].playsUp", contains(false, true, false, false))
            jsonPath("$.activities[*].hasTeams", contains(true, true, false, false))
            jsonPath("$.activities[0].defaultTeamId") { value(own.id.toString()) }
            jsonPath("$.activities[1].defaultTeamId") { value(olderTeam.id.toString()) }
            jsonPath("$.teams[*].name", contains("Infantis", "Iniciados A"))
        }
        get("/choices?season=2025/2026").andExpect { status { isBadRequest() } }
    }

    @Test
    fun `teams come by age, as the levels do, and not by name`() {
        team("Juniores", activity("Futsal", "Juniores", listOf(2008, 2009)))
        team("Juvenis", activity("Futsal", "Juvenis", listOf(2010, 2011)))
        team("Infantis B", infantis)
        team("Infantis A", infantis)

        get("/choices?season=$SEASON").andExpect {
            status { isOk() }
            jsonPath("$.teams[*].name", contains("Infantis A", "Infantis B", "Juvenis", "Juniores"))
        }
    }

    // --- Adding ---

    @Test
    fun `adding enrols the athlete for the club, in the teams picked, and tells the guardian once`() {
        enroll(infantis)
        val team = team("Voleibol A", volleyball)
        team("Voleibol B", volleyball)

        add(volleyball, listOf(team)).andExpect { status { isNoContent() } }

        val added = enrollments().single { it.activity.id == volleyball.id }
        assertThat(added.status).isEqualTo(EnrollmentStatus.ACTIVE)
        val submission = submissionRepository.findById(added.submission.id!!).get()
        assertThat(submission.origin).isEqualTo(EnrollmentOrigin.CLUB)
        assertThat(submission.consentSource).isEqualTo(ConsentSource.FORM)
        assertThat(submission.snapshot).containsKey("activities")
        assertThat(teams()).containsExactly(team.id)
        verify(emailService).sendEnrollmentChanges(
            any(), eq(athlete.name), eq(listOf("Voleibol - Infantis")), eq(emptyList()), eq(SEASON), any(),
        )
    }

    @Test
    fun `an athlete with no consents on file needs them on paper first`() {
        add(infantis).andExpect {
            status { isBadRequest() }
            jsonPath("$.detail") { value("Confirme que o encarregado de educação assinou as autorizações em papel") }
        }
        assertThat(enrollments()).isEmpty()

        add(infantis, paperConsents = true).andExpect { status { isNoContent() } }

        val submission = submissionRepository.findByAthleteId(athlete.id!!).single()
        assertThat(submission.consentsPending).isFalse()
        assertThat(submission.consentImage).isNull()
        assertThat(submission.consentSource).isEqualTo(ConsentSource.PAPER)
        // The activity had no team yet, so its first one is created.
        assertThat(teamRepository.findByActivityIdIn(listOf(infantis.id!!)).map { it.id }).isEqualTo(teams())
        get("").andExpect { jsonPath("$.consentsOnFile") { value(true) } }
    }

    @Test
    fun `a full activity puts the athlete on its waiting list, once the admin has seen it is full`() {
        enroll(infantis)
        fill(volleyball, places = 1, waitlist = true)
        val team = team("Voleibol A", volleyball)

        add(volleyball, listOf(team)).andExpect {
            status { isConflict() }
            jsonPath("$.code") { value("PLACES_CHANGED") }
        }
        get("/preview?activityId=${volleyball.id}").andExpect {
            jsonPath("$.waitlisted") { value(true) }
            jsonPath("$.cost.monthlyAfter") { value(25.00) }
        }

        add(volleyball, listOf(team), waitlisted = true).andExpect { status { isNoContent() } }

        assertThat(enrollments().single { it.activity.id == volleyball.id }.status)
            .isEqualTo(EnrollmentStatus.WAITLISTED)
        assertThat(teams()).isEmpty()
        verify(emailService).sendEnrollmentChanges(
            any(), any(), eq(listOf("Voleibol - Infantis (lista de espera)")), any(), any(), any(),
        )
        add(volleyball, waitlisted = true).andExpect { status { isBadRequest() } }
    }

    @Test
    fun `an activity without places, of a past season or for other ages is refused, and so is another sport's team`() {
        enroll(infantis)
        fill(volleyball, places = 1, waitlist = false)
        val past = activity("Xadrez", "Todos", listOf(2015), season = "2025/2026")
        val younger = activity("Futsal", "Petizes", listOf(2018))
        val chess = activity("Xadrez", "Todos", listOf(2015))
        listOf(volleyball, past, younger, infantis).forEach {
            get("/preview?activityId=${it.id}").andExpect { status { isBadRequest() } }
            add(it).andExpect { status { isBadRequest() } }
        }

        add(chess, listOf(team("Infantis", infantis))).andExpect { status { isBadRequest() } }

        assertThat(enrollments()).hasSize(1)
        verifyNoInteractions(emailService)
    }

    // --- Changing ---

    @Test
    fun `changing the activity keeps the enrolment, moves the teams and tells nobody`() {
        val futsal = enroll(infantis)
        val left = seat(team("Infantis A", infantis), jersey = 7)
        val kept = seat(team("Iniciados A", iniciados), jersey = 10)
        val joined = team("Iniciados B", iniciados)

        change(futsal, iniciados, listOf(kept, joined)).andExpect { status { isNoContent() } }

        val changed = enrollments().single()
        assertThat(changed.id).isEqualTo(futsal.id)
        assertThat(changed.activity.id).isEqualTo(iniciados.id)
        assertThat(changed.effectiveStartDate).isEqualTo(START)
        assertThat(teams()).containsExactlyInAnyOrder(kept.id, joined.id).doesNotContain(left.id)
        assertThat(jerseyIn(kept)).isEqualTo(10)
        verifyNoInteractions(emailService)
    }

    @Test
    fun `a month already billed stays as it was, and the next has the new price`() {
        val futsal = enroll(infantis)
        val parentId = athlete.parent.id!!
        // Billed on a catch-up invoice: the month's regular one is still to be made.
        invoice(futsal, "2026-11", offCycle = true)

        change(futsal, iniciados).andExpect { status { isNoContent() } }

        assertThat(invoiceGenerationService.generateForParent(parentId, "2026-11")).isNull()
        val december = invoiceGenerationService.generateForParent(parentId, "2026-12")!!
        assertThat(december.netAmount).isEqualByComparingTo("30.00")
        assertThat(december.lineItems.single().description).startsWith("Futsal - Iniciados")
    }

    @Test
    fun `the place left goes to the first on the waiting list`() {
        val futsal = enroll(infantis)
        infantis.maxAthletes = 1
        infantis = activityRepository.saveAndFlush(infantis)
        val next = enroll(infantis, EnrollmentStatus.WAITLISTED, athlete())

        get("/preview?activityId=${iniciados.id}&enrollmentId=${futsal.id}").andExpect {
            jsonPath("$.promotes") { value(true) }
            jsonPath("$.cost.monthlyBefore") { value(25.00) }
            jsonPath("$.cost.monthlyAfter") { value(30.00) }
        }
        change(futsal, iniciados).andExpect { status { isNoContent() } }

        assertThat(enrollmentRepository.findById(next.id!!).get().status).isEqualTo(EnrollmentStatus.ACTIVE)
        verify(emailService).sendWaitlistOpening(any(), eq(next.athlete.name), any(), any())
        verify(emailService, never()).sendEnrollmentChanges(any(), any(), any(), any(), any(), any())
    }

    @Test
    fun `changing to a full activity waits in line, keeping the place until the switch`() {
        val futsal = enroll(infantis)
        val blocker = fill(volleyball, places = 1, waitlist = true)
        val team = seat(team("Infantis A", infantis))

        change(futsal, volleyball, waitlisted = true).andExpect { status { isNoContent() } }

        val waiting = enrollments().single { it.activity.id == volleyball.id }
        assertThat(waiting.status).isEqualTo(EnrollmentStatus.WAITLISTED)
        assertThat(enrollmentRepository.findById(futsal.id!!).get().replacedByEnrollmentId).isEqualTo(waiting.id)
        assertThat(teams()).containsExactly(team.id)
        verifyNoInteractions(emailService)

        cancellationService.cancel(blocker)

        assertThat(enrollmentRepository.findById(waiting.id!!).get().status).isEqualTo(EnrollmentStatus.ACTIVE)
        assertThat(enrollmentRepository.findById(futsal.id!!).get().status).isEqualTo(EnrollmentStatus.CANCELLED)
        verify(emailService).sendEnrollmentChanges(
            any(), eq(athlete.name), any(), eq(listOf("Futsal - Infantis")), any(), any(),
        )
    }

    @Test
    fun `changing the activity waited for gives an open one straight to the place kept meanwhile`() {
        val futsal = enroll(infantis)
        val waiting = enroll(volleyball, EnrollmentStatus.WAITLISTED)
        replace(futsal, by = waiting)
        val chess = activity("Xadrez", "Todos", listOf(2015))

        get("/preview?activityId=${chess.id}&enrollmentId=${waiting.id}").andExpect {
            jsonPath("$.waitlisted") { value(false) }
            jsonPath("$.stopsWaitingFor[0].sport") { value("Voleibol") }
            jsonPath("$.ends.length()") { value(0) }
        }
        change(waiting, chess).andExpect { status { isNoContent() } }

        val moved = enrollmentRepository.findById(futsal.id!!).get()
        assertThat(moved.activity.id).isEqualTo(chess.id)
        assertThat(moved.replacedByEnrollmentId).isNull()
        assertThat(enrollmentRepository.findById(waiting.id!!).get().status).isEqualTo(EnrollmentStatus.CANCELLED)
        verifyNoInteractions(emailService)
    }

    @Test
    fun `only the teams can change too`() {
        val futsal = enroll(infantis)
        val kept = seat(team("Infantis A", infantis), jersey = 7)
        seat(team("Infantis B", infantis))
        val joined = team("Iniciados", iniciados)

        change(futsal, infantis, listOf(kept, joined)).andExpect { status { isNoContent() } }

        assertThat(teams()).containsExactlyInAnyOrder(kept.id, joined.id)
        assertThat(jerseyIn(kept)).isEqualTo(7)

        change(futsal, infantis).andExpect { status { isNoContent() } }
        assertThat(teams()).isEmpty()
    }

    // --- The history ---

    @Test
    fun `the history tells who added, changed and removed an activity`() {
        val teamA = team("Infantis A", infantis)
        val teamB = team("Infantis B", infantis)

        add(volleyball, paperConsents = true).andExpect { status { isNoContent() } }
        val enrolled = enrollments().single()
        change(enrolled, infantis, listOf(teamA)).andExpect { status { isNoContent() } }
        change(enrolled, infantis, listOf(teamB, teamA)).andExpect { status { isNoContent() } }
        change(enrolled, infantis, listOf(teamA, teamB)).andExpect { status { isNoContent() } }
        change(enrolled, infantis).andExpect { status { isNoContent() } }
        remove(enrolled).andExpect { status { isNoContent() } }

        val events = athleteEventService.historyOf(athlete.id!!).reversed()
        val volleyballName = "Voleibol · Infantis"
        val infantisName = "Futsal · Infantis"
        assertThat(events.map { it.type to it.details }).containsExactly(
            AthleteEventType.ACTIVITY_ADDED to mapOf("activity" to volleyballName, "season" to SEASON),
            AthleteEventType.ACTIVITY_CHANGED to
                mapOf("from" to volleyballName, "to" to infantisName, "season" to SEASON),
            // The same teams in another order change nothing.
            AthleteEventType.ACTIVITY_CHANGED to mapOf(
                "activity" to infantisName,
                "teamsFrom" to "Infantis A",
                "teamsTo" to "Infantis A, Infantis B",
                "season" to SEASON,
            ),
            AthleteEventType.ACTIVITY_CHANGED to mapOf(
                "activity" to infantisName,
                "teamsFrom" to "Infantis A, Infantis B",
                "teamsTo" to null,
                "season" to SEASON,
            ),
            AthleteEventType.ACTIVITY_REMOVED to mapOf("activity" to infantisName, "season" to SEASON),
            AthleteEventType.ARCHIVED to null,
        )
        assertThat(events.map { it.actor }).allMatch { it.startsWith("admin:") }
    }

    @Test
    fun `the history has a wait given up with a change, and one asked for`() {
        val futsal = enroll(infantis)
        val waiting = enroll(iniciados, EnrollmentStatus.WAITLISTED)
        replace(futsal, by = waiting)
        fill(volleyball, places = 1, waitlist = true)

        change(futsal, volleyball, waitlisted = true).andExpect { status { isNoContent() } }

        assertThat(athleteEventService.historyOf(athlete.id!!).map { it.type to it.details }).containsExactlyInAnyOrder(
            AthleteEventType.ACTIVITY_CHANGED to mapOf(
                "from" to "Futsal · Infantis",
                "to" to "Voleibol · Infantis",
                "season" to SEASON,
                "waitlisted" to "true",
            ),
            AthleteEventType.ACTIVITY_REMOVED to
                mapOf("activity" to "Futsal · Iniciados", "season" to SEASON, "waitlisted" to "true"),
        )
    }

    // --- Removing ---

    @Test
    fun `removing applies the invoice decisions, leaves only its own teams and tells the guardian once`() {
        val futsal = enroll(infantis)
        val second = enroll(iniciados)
        seat(team("Infantis A", infantis))
        val stays = seat(team("Iniciados A", iniciados))
        val invoice = invoice(futsal, YearMonth.now().toString())

        get("/${futsal.id}/removal").andExpect {
            status { isOk() }
            jsonPath("$.athleteArchived") { value(false) }
            jsonPath("$.parentArchived") { value(false) }
            // 25 € and 30 €, each with the second activity's 10% off.
            jsonPath("$.monthlyBefore") { value(49.50) }
            jsonPath("$.monthlyAfter") { value(30.00) }
            jsonPath("$.invoices[0].invoiceId") { value(invoice.id.toString()) }
            jsonPath("$.invoices[0].enrollmentAmount") { value(25.00) }
        }
        remove(futsal, InvoiceAdjustment(invoice.id!!, InvoiceAdjustmentAction.DISABLE))
            .andExpect { status { isNoContent() } }

        assertThat(enrollmentRepository.findById(futsal.id!!).get().billingSettledAt).isNotNull()
        assertThat(enrollmentRepository.findById(second.id!!).get().status).isEqualTo(EnrollmentStatus.ACTIVE)
        assertThat(teams()).containsExactly(stays.id)
        assertThat(invoiceRepository.findById(invoice.id!!).get().status).isEqualTo(InvoiceStatus.CANCELLED)
        val cancelled = argumentCaptor<List<CancelledInvoice>>()
        verify(emailService).sendEnrollmentChanges(
            any(), eq(athlete.name), eq(emptyList()), eq(listOf("Futsal - Infantis")), eq(SEASON), cancelled.capture(),
        )
        assertThat(cancelled.firstValue).hasSize(1)
        assertThat(athleteRepository.findById(athlete.id!!).get().deletedAt).isNull()
    }

    @Test
    fun `removing the last activity archives the athlete and the guardian, as the dialog says`() {
        val futsal = enroll(infantis)
        enroll(activity("Futsal", "Benjamins", listOf(2015), season = "2025/2026"))

        get("/${futsal.id}/removal").andExpect {
            jsonPath("$.athleteArchived") { value(true) }
            jsonPath("$.parentArchived") { value(true) }
            jsonPath("$.monthlyAfter") { value(0) }
        }
        remove(futsal).andExpect { status { isNoContent() } }

        val archived = athleteRepository.findById(athlete.id!!).get()
        assertThat(archived.deletedAt).isNotNull()
        assertThat(archived.archivedReason).isEqualTo(ArchivedReason.NO_LIVE_ENROLLMENTS)
        assertThat(parentRepository.findById(athlete.parent.id!!).get().deletedAt).isNotNull()

        // Archived: nothing more changes until they are restored.
        add(volleyball).andExpect { status { isBadRequest() } }
    }

    @Test
    fun `an activity of the next season keeps the athlete`() {
        val futsal = enroll(infantis)
        enroll(activity("Futsal", "Iniciados", listOf(2015), season = NEXT_SEASON))

        get("/${futsal.id}/removal").andExpect { jsonPath("$.athleteArchived") { value(false) } }
        remove(futsal).andExpect { status { isNoContent() } }

        assertThat(athleteRepository.findById(athlete.id!!).get().deletedAt).isNull()
    }

    @Test
    fun `an activity that ended meanwhile, or is another athlete's, is not found`() {
        val ended = enroll(infantis, EnrollmentStatus.CANCELLED)
        val someoneElses = enroll(infantis, forAthlete = athlete())

        listOf(ended, someoneElses).forEach {
            get("/${it.id}/removal").andExpect { status { isNotFound() } }
            remove(it).andExpect { status { isNotFound() } }
            change(it, volleyball).andExpect { status { isNotFound() } }
        }
        assertThat(enrollmentRepository.findById(someoneElses.id!!).get().status).isEqualTo(EnrollmentStatus.ACTIVE)
    }

    // --- Requests ---

    private val url get() = "/api/v1/admin/athletes/${athlete.id}/activities"

    private fun get(path: String): ResultActionsDsl = mockMvc.get("$url$path")

    private fun add(
        activity: Activity,
        teams: List<Team> = emptyList(),
        paperConsents: Boolean = false,
        waitlisted: Boolean = false,
    ): ResultActionsDsl = mockMvc.post(url) {
        json(AddAthleteActivityRequest(activity.id!!, teams.map { it.id!! }, paperConsents, waitlisted))
    }

    private fun change(
        enrollment: Enrollment,
        activity: Activity,
        teams: List<Team> = emptyList(),
        waitlisted: Boolean = false,
    ): ResultActionsDsl = mockMvc.put("$url/${enrollment.id}") {
        json(ChangeAthleteActivityRequest(activity.id!!, teams.map { it.id!! }, waitlisted))
    }

    private fun remove(enrollment: Enrollment, vararg decisions: InvoiceAdjustment): ResultActionsDsl =
        mockMvc.post("$url/${enrollment.id}/removal") { json(RemoveAthleteActivityRequest(decisions.toList())) }

    private fun MockHttpServletRequestDsl.json(body: Any) {
        contentType = MediaType.APPLICATION_JSON
        content = objectMapper.writeValueAsString(body)
    }

    // --- Data ---

    private fun enrollments(): List<Enrollment> = enrollmentRepository.findByAthleteId(athlete.id!!)

    private fun teams(): List<UUID?> = teamAthleteRepository.findByIdAthleteId(athlete.id!!).map { it.id.teamId }

    private fun jerseyIn(team: Team): Int? =
        teamAthleteRepository.findById(TeamAthleteId(team.id!!, athlete.id!!)).get().jerseyNumber

    private fun athlete(): Athlete {
        val parent = parentRepository.saveAndFlush(
            Parent(name = "Carla", email = "act-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
        )
        return athleteRepository.saveAndFlush(
            Athlete(
                name = "Martim ${System.nanoTime()}",
                birthDate = LocalDate.of(2015, 4, 2),
                gender = Gender.M,
                parent = parent,
            ),
        )
    }

    private fun activity(
        sport: String,
        level: String,
        years: List<Int>,
        season: String = SEASON,
        price: String = "25.00",
    ): Activity = activityRepository.saveAndFlush(
        Activity(
            sport = sport,
            level = level,
            season = season,
            price = BigDecimal(price),
            location = "Pavilhão",
            birthYears = years,
        ),
    )

    private fun enroll(
        activity: Activity,
        status: EnrollmentStatus = EnrollmentStatus.ACTIVE,
        forAthlete: Athlete = athlete,
    ): Enrollment {
        val submission = EnrollmentSubmission(forAthlete, forAthlete.parent, activity.season)
        submission.recordConsents(cancel = true, data = true, image = null, source = ConsentSource.FORM)
        submissionRepository.saveAndFlush(submission)
        return enrollmentRepository.saveAndFlush(
            Enrollment(submission, forAthlete, activity, effectiveStartDate = START, status = status),
        )
    }

    /** Someone else takes the only place in [activity]. */
    private fun fill(activity: Activity, places: Int, waitlist: Boolean): Enrollment {
        activity.maxAthletes = places
        activity.waitlistEnabled = waitlist
        return enroll(activityRepository.saveAndFlush(activity), forAthlete = athlete())
    }

    private fun replace(current: Enrollment, by: Enrollment) {
        current.replacedByEnrollmentId = by.id
        enrollmentRepository.saveAndFlush(current)
    }

    private fun team(name: String, activity: Activity): Team =
        teamRepository.saveAndFlush(Team(name = name, activity = activity))

    private fun seat(team: Team, jersey: Int? = null, position: PlayerPosition? = null): Team {
        teamAthleteRepository.saveAndFlush(
            TeamAthlete(TeamAthleteId(team.id!!, athlete.id!!), team, athlete, jersey, position),
        )
        return team
    }

    private fun invoice(enrollment: Enrollment, month: String, offCycle: Boolean = false): Invoice {
        val invoice = Invoice(
            parent = athlete.parent,
            referenceMonth = month,
            grossAmount = BigDecimal("25.00"),
            netAmount = BigDecimal("25.00"),
            status = InvoiceStatus.SENT,
            offCycle = offCycle,
        )
        invoice.lineItems += InvoiceLineItem(
            invoice = invoice,
            enrollment = enrollment,
            description = "Futsal",
            amount = BigDecimal("25.00"),
            type = LineItemType.MONTHLY_FEE,
        )
        return invoiceRepository.saveAndFlush(invoice)
    }

    private companion object {
        const val SEASON = "2026/2027"
        const val NEXT_SEASON = "2027/2028"
        val START: LocalDate = LocalDate.of(2026, 9, 1)
    }
}
