package pt.adcca.controller

import java.math.BigDecimal
import java.time.LocalDate
import java.time.YearMonth
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.ArchivedReason
import pt.adcca.model.Athlete
import pt.adcca.model.AthleteCoGuardian
import pt.adcca.model.AthleteEventType
import pt.adcca.model.ColoniasEdition
import pt.adcca.model.ColoniasEnrollment
import pt.adcca.model.Enrollment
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
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteCoGuardianRepository
import pt.adcca.repository.AthleteEventRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.ColoniasEditionRepository
import pt.adcca.repository.ColoniasEnrollmentRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentCreditRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamAthleteRepository
import pt.adcca.repository.TeamRepository

/** Admin archive / restore of an athlete: the athlete is the truth, enrollments are the log. */
class AthleteLifecycleIT : IntegrationTestBase() {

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
    @Autowired private lateinit var parentCreditRepository: ParentCreditRepository
    @Autowired private lateinit var athleteEventRepository: AthleteEventRepository
    @Autowired private lateinit var coloniasEditionRepository: ColoniasEditionRepository
    @Autowired private lateinit var coloniasEnrollmentRepository: ColoniasEnrollmentRepository
    @Autowired private lateinit var coGuardianRepository: AthleteCoGuardianRepository

    private val season = "2026/2027"

    @BeforeEach
    fun activeSeason() {
        seasonRepository.save(Season(name = season, isActive = true))
    }

    @Test
    fun `archive cancels live enrollments, leaves the team and archives the parent with its last athlete`() {
        val parent = parent()
        val athlete = athlete(parent)
        val futsal = activity("Futsal")
        val chess = activity("Xadrez")
        val active = enroll(athlete, futsal, EnrollmentStatus.ACTIVE)
        val waitlisted = enroll(athlete, chess, EnrollmentStatus.WAITLISTED)
        val team = teamRepository.saveAndFlush(Team(name = "A", activity = futsal))
        teamAthleteRepository.saveAndFlush(
            TeamAthlete(id = TeamAthleteId(team.id!!, athlete.id!!), team = team, athlete = athlete),
        )

        mockMvc.post("/api/v1/admin/athletes/${athlete.id}/archive")
            .andExpect { status { isNoContent() } }

        assertEquals(EnrollmentStatus.CANCELLED, enrollmentRepository.findById(active.id!!).get().status)
        assertEquals(EnrollmentStatus.CANCELLED, enrollmentRepository.findById(waitlisted.id!!).get().status)
        val archived = athleteRepository.findById(athlete.id!!).get()
        assertNotNull(archived.deletedAt)
        assertEquals(ArchivedReason.ADMIN_ARCHIVED, archived.archivedReason)
        assertTrue(teamAthleteRepository.findByIdAthleteId(athlete.id!!).isEmpty())
        assertNotNull(parentRepository.findById(parent.id!!).get().deletedAt)
        mockMvc.get("/api/v1/admin/athletes/${athlete.id}").andExpect {
            jsonPath("$.deletedAt") { exists() }
            jsonPath("$.archivedReason") { value("ADMIN_ARCHIVED") }
        }
        val events = athleteEventRepository.findByAthleteIdOrderByCreatedAtDesc(athlete.id!!)
        assertEquals(listOf(AthleteEventType.ARCHIVED), events.map { it.type })
    }

    @Test
    fun `the parent stays active while a sibling is active, and past seasons keep their teams`() {
        val parent = parent()
        val athlete = athlete(parent)
        athlete(parent)
        val past = activityRepository.saveAndFlush(
            Activity(sport = "Futsal", level = "Old${System.nanoTime()}", season = "2025/2026", price = BigDecimal.TEN, location = "Pav"),
        )
        val pastTeam = teamRepository.saveAndFlush(Team(name = "Old", activity = past))
        teamAthleteRepository.saveAndFlush(
            TeamAthlete(id = TeamAthleteId(pastTeam.id!!, athlete.id!!), team = pastTeam, athlete = athlete),
        )

        mockMvc.post("/api/v1/admin/athletes/${athlete.id}/archive")
            .andExpect { status { isNoContent() } }

        assertNull(parentRepository.findById(parent.id!!).get().deletedAt)
        assertEquals(1, teamAthleteRepository.findByIdAthleteId(athlete.id!!).size)
    }

    @Test
    fun `a guardian who co-guards another active child stays, and the preview says so`() {
        val parent = parent()
        val athlete = athlete(parent)
        coGuardianRepository.saveAndFlush(AthleteCoGuardian(athlete = athlete(parent()), parent = parent))

        mockMvc.get("/api/v1/admin/athletes/${athlete.id}/archive-preview")
            .andExpect { jsonPath("$.parentArchived") { value(false) } }
        mockMvc.post("/api/v1/admin/athletes/${athlete.id}/archive").andExpect { status { isNoContent() } }

        assertNull(parentRepository.findById(parent.id!!).get().deletedAt)
    }

    @Test
    fun `the preview lists invoices to decide on and pending purchases, and the decisions are applied`() {
        val parent = parent()
        val athlete = athlete(parent)
        val enrollment = enroll(athlete, activity("Futsal"), EnrollmentStatus.ACTIVE)
        val invoice = paidInvoice(parent, enrollment)
        val edition = coloniasEditionRepository.saveAndFlush(
            ColoniasEdition(
                name = "Verão",
                startDate = LocalDate.of(2027, 7, 1),
                endDate = LocalDate.of(2027, 7, 15),
                season = season,
                price = BigDecimal("100.00"),
            ),
        )
        coloniasEnrollmentRepository.saveAndFlush(
            ColoniasEnrollment(
                edition = edition,
                athlete = athlete,
                parent = parent,
                childName = athlete.name,
                childBirthDate = athlete.birthDate,
                amount = BigDecimal("100.00"),
                billingMonth = "2027-07",
            ),
        )

        mockMvc.get("/api/v1/admin/athletes/${athlete.id}/archive-preview").andExpect {
            status { isOk() }
            jsonPath("$.enrollments[0].enrollmentId") { value(enrollment.id.toString()) }
            jsonPath("$.enrollments[0].invoices[0].invoiceId") { value(invoice.id.toString()) }
            jsonPath("$.enrollments[0].invoices[0].allowedActions[1]") { value("CREDIT") }
            jsonPath("$.pendingPurchases[0]") { value("Colónias - Verão (${athlete.name})") }
            jsonPath("$.parentArchived") { value(true) }
        }

        mockMvc.post("/api/v1/admin/athletes/${athlete.id}/archive") {
            contentType = MediaType.APPLICATION_JSON
            content = """
                {"enrollments":[{"enrollmentId":"${enrollment.id}",
                  "adjustments":[{"invoiceId":"${invoice.id}","action":"CREDIT","amount":30.00}]}]}
            """.trimIndent()
        }.andExpect { status { isNoContent() } }

        val credits = parentCreditRepository.findByParentId(parent.id!!)
        assertEquals(0, BigDecimal("30.00").compareTo(credits.single().amount))
        assertNotNull(enrollmentRepository.findById(enrollment.id!!).get().billingSettledAt)
    }

    @Test
    fun `adjustments for an enrollment that is not live are rejected`() {
        val athlete = athlete(parent())
        val cancelled = enroll(athlete, activity("Futsal"), EnrollmentStatus.CANCELLED)

        mockMvc.post("/api/v1/admin/athletes/${athlete.id}/archive") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"enrollments":[{"enrollmentId":"${cancelled.id}","adjustments":[]}]}"""
        }.andExpect { status { isBadRequest() } }

        assertNull(athleteRepository.findById(athlete.id!!).get().deletedAt)
    }

    @Test
    fun `archiving twice is refused`() {
        val athlete = athlete(parent())
        mockMvc.post("/api/v1/admin/athletes/${athlete.id}/archive").andExpect { status { isNoContent() } }
        mockMvc.post("/api/v1/admin/athletes/${athlete.id}/archive").andExpect { status { isBadRequest() } }
    }

    @Test
    fun `restore brings back the athlete and its parent but not the enrollments`() {
        val parent = parent()
        val athlete = athlete(parent)
        val enrollment = enroll(athlete, activity("Futsal"), EnrollmentStatus.ACTIVE)
        mockMvc.post("/api/v1/admin/athletes/${athlete.id}/archive").andExpect { status { isNoContent() } }

        mockMvc.put("/api/v1/admin/athletes/${athlete.id}/restore").andExpect { status { isNoContent() } }

        val restored = athleteRepository.findById(athlete.id!!).get()
        assertNull(restored.deletedAt)
        assertNull(restored.archivedReason)
        assertNull(parentRepository.findById(parent.id!!).get().deletedAt)
        assertEquals(EnrollmentStatus.CANCELLED, enrollmentRepository.findById(enrollment.id!!).get().status)
        mockMvc.get("/api/v1/admin/athletes/${athlete.id}/history").andExpect {
            jsonPath("$[0].type") { value("RESTORED") }
            jsonPath("$[1].type") { value("ARCHIVED") }
            jsonPath("$[1].reason") { value("ADMIN_ARCHIVED") }
        }
    }

    @Test
    fun `restoring an athlete that is not archived is refused`() {
        val athlete = athlete(parent())
        mockMvc.put("/api/v1/admin/athletes/${athlete.id}/restore").andExpect { status { isBadRequest() } }
    }

    @Test
    fun `bulk archive lists athletes that did not renew and archives the admin's pick`() {
        val parent = parent()
        val renewed = athlete(parent)
        enroll(renewed, activity("Futsal"), EnrollmentStatus.ACTIVE)
        val lapsed = athlete(parent)
        val alsoLapsed = athlete(parent())

        mockMvc.get("/api/v1/admin/athletes/inactive").andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(2) }
        }

        mockMvc.post("/api/v1/admin/athletes/archive-inactive") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"athleteIds":["${lapsed.id}","${renewed.id}"]}"""
        }.andExpect {
            status { isOk() }
            jsonPath("$.archived") { value(1) }
        }

        assertEquals(ArchivedReason.NO_LIVE_ENROLLMENTS, athleteRepository.findById(lapsed.id!!).get().archivedReason)
        assertNull(athleteRepository.findById(renewed.id!!).get().deletedAt)
        assertNull(athleteRepository.findById(alsoLapsed.id!!).get().deletedAt)
        assertNull(parentRepository.findById(parent.id!!).get().deletedAt)
    }

    @Test
    fun `bulk archive works on the season the admin is viewing`() {
        val next = "2027/2028"
        seasonRepository.findByName(next).orElseGet { seasonRepository.save(Season(name = next)) }
        val notRenewed = athlete(parent())
        enroll(notRenewed, activity("Futsal"), EnrollmentStatus.ACTIVE)
        val renewed = athlete(parent())
        enroll(renewed, activity("Futsal", next), EnrollmentStatus.ACTIVE)

        val listed = mockMvc.get("/api/v1/admin/athletes/inactive?season=$next")
            .andExpect { status { isOk() } }.andReturn().response.contentAsString
        assertTrue(listed.contains(notRenewed.id.toString()))
        assertFalse(listed.contains(renewed.id.toString()))

        mockMvc.post("/api/v1/admin/athletes/archive-inactive?season=$next") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"athleteIds":["${notRenewed.id}","${renewed.id}"]}"""
        }.andExpect { jsonPath("$.archived") { value(1) } }
        assertEquals(ArchivedReason.NO_LIVE_ENROLLMENTS, athleteRepository.findById(notRenewed.id!!).get().archivedReason)
        assertNull(athleteRepository.findById(renewed.id!!).get().deletedAt)

        mockMvc.get("/api/v1/admin/athletes/inactive?season=1999/2000").andExpect { status { isNotFound() } }
    }

    @Test
    fun `leaving one season cancels only that season's enrollments and keeps the athlete`() {
        val next = "2027/2028"
        seasonRepository.findByName(next).orElseGet { seasonRepository.save(Season(name = next)) }
        val athlete = athlete(parent())
        val now = enroll(athlete, activity("Futsal"), EnrollmentStatus.ACTIVE)
        val later = enroll(athlete, activity("Futsal", next), EnrollmentStatus.ACTIVE)

        mockMvc.get("/api/v1/admin/athletes/${athlete.id}/season-cancel-preview?season=$next").andExpect {
            status { isOk() }
            jsonPath("$.enrollments.length()") { value(1) }
            jsonPath("$.enrollments[0].enrollmentId") { value(later.id.toString()) }
            jsonPath("$.parentArchived") { value(false) }
        }
        mockMvc.post("/api/v1/admin/athletes/${athlete.id}/cancel-season?season=$next")
            .andExpect { status { isNoContent() } }

        assertEquals(EnrollmentStatus.CANCELLED, enrollmentRepository.findById(later.id!!).get().status)
        assertEquals(EnrollmentStatus.ACTIVE, enrollmentRepository.findById(now.id!!).get().status)
        assertNull(athleteRepository.findById(athlete.id!!).get().deletedAt)
        val event = athleteEventRepository.findByAthleteIdOrderByCreatedAtDesc(athlete.id!!).single()
        assertEquals(AthleteEventType.ACTIVITY_REMOVED, event.type)
        assertEquals(next, event.details!!["season"])
    }

    @Test
    fun `archiving leaves the club, cancelling live enrollments of every season`() {
        val next = "2027/2028"
        seasonRepository.findByName(next).orElseGet { seasonRepository.save(Season(name = next)) }
        val athlete = athlete(parent())
        val later = enroll(athlete, activity("Futsal", next), EnrollmentStatus.ACTIVE)

        mockMvc.post("/api/v1/admin/athletes/${athlete.id}/archive").andExpect { status { isNoContent() } }

        assertEquals(EnrollmentStatus.CANCELLED, enrollmentRepository.findById(later.id!!).get().status)
        assertNotNull(athleteRepository.findById(athlete.id!!).get().deletedAt)
    }

    @Test
    fun `a past season still lists an athlete archived since, with what they had then`() {
        val past = "2025/2026"
        seasonRepository.findByName(past).orElseGet { seasonRepository.save(Season(name = past)) }
        val athlete = athlete(parent())
        enroll(athlete, activity("Futsal", past), EnrollmentStatus.ACTIVE)
        athlete.deletedAt = java.time.Instant.now()
        athleteRepository.saveAndFlush(athlete)

        mockMvc.get("/api/v1/admin/athletes?season=$past").andExpect {
            status { isOk() }
            jsonPath("$[?(@.id == '${athlete.id}')].status") { value("ACTIVE") }
            jsonPath("$[?(@.id == '${athlete.id}')].activeSports[0]") { value("Futsal") }
            jsonPath("$[?(@.id == '${athlete.id}')].deletedAt") { exists() }
        }
        mockMvc.get("/api/v1/admin/athletes").andExpect {
            jsonPath("$[?(@.id == '${athlete.id}')]") { isEmpty() }
        }
    }

    @Test
    fun `the archived list has everyone archived, signed up this season or not, but nobody erased`() {
        val now = java.time.Instant.now()
        val archived = athleteRepository.saveAndFlush(athlete(parent()).apply { deletedAt = now })
        val erased = athleteRepository.saveAndFlush(
            athlete(parent()).apply {
                deletedAt = now
                anonymizedAt = now
            },
        )

        mockMvc.get("/api/v1/admin/athletes?includeArchived=true&season=$season").andExpect {
            status { isOk() }
            jsonPath("$[?(@.id == '${archived.id}')].status") { value("ARCHIVED") }
            jsonPath("$[?(@.id == '${erased.id}')]") { isEmpty() }
        }
    }

    private fun parent(): Parent = parentRepository.saveAndFlush(
        Parent(name = "P", email = "life-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
    )

    private fun athlete(parent: Parent): Athlete = athleteRepository.saveAndFlush(
        Athlete(name = "Atleta ${System.nanoTime()}", birthDate = LocalDate.of(2015, 1, 1), gender = Gender.M, parent = parent),
    )

    private fun activity(sport: String, inSeason: String = season): Activity = activityRepository.saveAndFlush(
        Activity(sport = sport, level = "L${System.nanoTime()}", season = inSeason, price = BigDecimal("30.00"), location = "Pav"),
    )

    private fun enroll(athlete: Athlete, activity: Activity, status: EnrollmentStatus): Enrollment {
        val submission = submissionRepository.saveAndFlush(
            EnrollmentSubmission(
                athlete = athlete,
                parent = athlete.parent,
                season = activity.season,
                consentCancel = true,
                consentData = true,
            ),
        )
        return enrollmentRepository.saveAndFlush(
            Enrollment(submission = submission, athlete = athlete, activity = activity, status = status),
        )
    }

    private fun paidInvoice(parent: Parent, enrollment: Enrollment): Invoice {
        val invoice = Invoice(
            parent = parent,
            referenceMonth = YearMonth.now().toString(),
            grossAmount = BigDecimal("30.00"),
            netAmount = BigDecimal("30.00"),
            status = InvoiceStatus.PAID,
        )
        invoice.lineItems.add(
            InvoiceLineItem(
                invoice = invoice,
                enrollment = enrollment,
                description = "Futsal",
                amount = BigDecimal("30.00"),
                type = LineItemType.MONTHLY_FEE,
            ),
        )
        return invoiceRepository.saveAndFlush(invoice)
    }
}
