package pt.adcca.service.cc

import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.mockito.kotlin.whenever
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.context.bean.override.mockito.MockitoBean
import pt.adcca.IntegrationTestBase
import pt.adcca.controller.dto.ActivitySelectionRequest
import pt.adcca.controller.dto.AthleteRequest
import pt.adcca.controller.dto.CreateEnrollmentRequest
import pt.adcca.controller.dto.ParentRequest
import pt.adcca.model.Activity
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Coach
import pt.adcca.model.CoachKind
import pt.adcca.model.Team
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.Season
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.service.EnrollmentService
import pt.adcca.service.AthleteService
import pt.adcca.service.SettingsService
import pt.adcca.controller.dto.UpdateAthleteRequest
import pt.adcca.service.notifications.AdminNotificationService

class CcExpiryServiceIT : IntegrationTestBase() {

    @Autowired private lateinit var ccExpiryService: CcExpiryService
    @Autowired private lateinit var enrollmentService: EnrollmentService
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var enrollmentRepository: EnrollmentRepository
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var ccRenewalService: CcRenewalService
    @Autowired private lateinit var adminNotificationService: AdminNotificationService
    @Autowired private lateinit var athleteService: AthleteService
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var parentRepository: pt.adcca.repository.ParentRepository

    // Payment day 31 keeps the after-commit catch-up billing from generating invoices (see
    // DuplicateReviewRecordingIT).
    @MockitoBean private lateinit var settingsService: SettingsService

    /** Mid-season: the cutoff is today + 60 days (13 December 2026). */
    private val today = LocalDate.of(2026, 10, 14)

    @BeforeEach
    fun setup() {
        whenever(settingsService.getSettings()).thenReturn(AssociationSettings(paymentDayOfMonth = 31))
        seasonRepository.findAll().filter { it.isActive }.forEach { it.isActive = false; seasonRepository.saveAndFlush(it) }
        val season = seasonRepository.findByName("2026/2027").orElseGet { seasonRepository.saveAndFlush(Season(name = "2026/2027")) }
        season.isActive = true
        seasonRepository.saveAndFlush(season)
        if (activityRepository.findBySeasonAndSportAndLevel("2026/2027", "Futsal", "PETIZES").isEmpty()) {
            activityRepository.save(
                Activity(
                    sport = "Futsal",
                    level = "PETIZES",
                    season = "2026/2027",
                    price = BigDecimal("30.00"),
                    location = "Pavilhão",
                    program = "Regular",
                    birthYears = listOf(2016, 2017),
                    schoolYears = listOf("ANO_4", "ANO_5"),
                ),
            )
        }
    }

    private fun enroll(ccValidity: LocalDate?): UUID = UUID.fromString(
        enrollmentService.createEnrollment(
            CreateEnrollmentRequest(
                athlete = AthleteRequest(
                    name = "Cc Atleta${System.nanoTime()}",
                    birthDate = LocalDate.of(2016, 5, 20),
                    gender = "M",
                    schoolYear = "ANO_5",
                    isCaldinhasStudent = false,
                    ccValidity = ccValidity,
                ),
                parent = ParentRequest(
                    name = "Cc Parent",
                    email = "cc-${System.nanoTime()}@test.com",
                    phone = "913456789",
                    relation = "PAI",
                    whatsAppConsent = false,
                ),
                selections = listOf(ActivitySelectionRequest(sport = "Futsal", level = "PETIZES")),
                isCoachChild = false,
                consentCancel = true,
                consentData = true,
            ),
            verifiedEmail = "cc-${System.nanoTime()}@test.com",
        ).athleteId,
    )

    private fun statusesFor(vararg ids: UUID): Map<UUID, CcExpiryStatus> =
        ccExpiryService.findExpiring(today).filter { it.athlete.id in ids }.associate { it.athlete.id!! to it.status }

    @Test
    fun `flags expired and soon-expiring CCs, expired first, and ignores the rest`() {
        val expiringLater = enroll(today.plusDays(50))
        val expired = enroll(today.minusDays(3))
        val expiringSoon = enroll(today.plusDays(5))
        val farAway = enroll(today.plusDays(200))
        val noValidity = enroll(null)

        val ids = setOf(expiringLater, expired, expiringSoon, farAway, noValidity)
        val order = ccExpiryService.findExpiring(today).map { it.athlete.id }.filter { it in ids }

        assertEquals(listOf(expired, expiringSoon, expiringLater), order)
        assertEquals(CcExpiryStatus.EXPIRED, statusesFor(expired)[expired])
        assertEquals(CcExpiryStatus.EXPIRING, statusesFor(expiringSoon)[expiringSoon])
    }

    @Test
    fun `ignores archived athletes but flags those with no live enrollment`() {
        val archived = enroll(today.plusDays(5))
        athleteRepository.findById(archived).get().let {
            it.deletedAt = java.time.Instant.now()
            athleteRepository.saveAndFlush(it)
        }
        val cancelled = enroll(today.plusDays(5))
        enrollmentRepository.findAll().filter { it.athlete.id == cancelled }.forEach {
            it.status = EnrollmentStatus.CANCELLED
            enrollmentRepository.saveAndFlush(it)
        }

        assertEquals(mapOf(cancelled to CcExpiryStatus.EXPIRING), statusesFor(archived, cancelled))
    }

    @Test
    fun `counts waitlisted enrollments`() {
        val waitlisted = enroll(today.plusDays(5))
        enrollmentRepository.findAll().filter { it.athlete.id == waitlisted }.forEach {
            it.status = EnrollmentStatus.WAITLISTED
            enrollmentRepository.saveAndFlush(it)
        }

        assertEquals(CcExpiryStatus.EXPIRING, statusesFor(waitlisted)[waitlisted])
    }

    private fun notificationFor(id: UUID) =
        adminNotificationService.getNotifications().ccExpiry.items.firstOrNull { it.athleteId == id.toString() }

    @Test
    fun `requesting a new CC records it and drops the item from the badge`() {
        // Expired relative to the real clock, so it is flagged whatever today's cutoff is.
        val athleteId = enroll(LocalDate.now().minusDays(1))
        val badgeBefore = adminNotificationService.getNotifications().badgeCount

        val response = ccRenewalService.request(athleteId)

        assertEquals(false, response.emailSent) // email is disabled in tests
        assertEquals(response.requestedAt, notificationFor(athleteId)?.renewalRequestedAt)
        assertEquals(badgeBefore - 1, adminNotificationService.getNotifications().badgeCount)
    }

    @Test
    fun `entering a new validity clears the pending request`() {
        val athleteId = enroll(LocalDate.now().minusDays(1))
        ccRenewalService.request(athleteId)
        val athlete = athleteRepository.findById(athleteId).get()

        athleteService.updateAthlete(
            athleteId,
            UpdateAthleteRequest(
                name = athlete.name,
                birthDate = athlete.birthDate,
                gender = athlete.gender.name,
                ccValidity = LocalDate.now().plusYears(5),
            ),
        )

        assertEquals(null, athleteRepository.findById(athleteId).get().ccRenewalRequestedAt)
        assertEquals(null, notificationFor(athleteId))
    }

    private fun coach(ccValidity: LocalDate?, kind: CoachKind = CoachKind.COACH, active: Boolean = true): Coach =
        coachRepository.saveAndFlush(
            Coach(name = "Equipa ${System.nanoTime()}", ccValidity = ccValidity, kind = kind, active = active),
        )

    private fun putOnATeam(vararg members: Coach) {
        val activity = activityRepository.findBySeasonAndSportAndLevel("2026/2027", "Futsal", "PETIZES").first()
        teamRepository.saveAndFlush(
            Team(name = "Equipa ${System.nanoTime()}", activity = activity, coaches = members.toMutableSet()),
        )
    }

    private fun teamStatuses(vararg members: Coach): Map<UUID, CcExpiryStatus> =
        ccExpiryService.findExpiringTeam(today).filter { it.coach.id in members.map { m -> m.id } }
            .associate { it.coach.id!! to it.status }

    @Test
    fun `flags coaches and staff on a team of the active season, expired first`() {
        val soon = coach(today.plusDays(5))
        val expired = coach(today.minusDays(2), CoachKind.STAFF)
        val farAway = coach(today.plusDays(200))
        val noValidity = coach(null)
        putOnATeam(soon, expired, farAway, noValidity)

        val ids = listOfNotNull(soon.id, expired.id, farAway.id, noValidity.id)
        val order = ccExpiryService.findExpiringTeam(today).map { it.coach.id }.filter { it in ids }

        assertEquals(listOf(expired.id, soon.id), order)
        assertEquals(CcExpiryStatus.EXPIRED, teamStatuses(expired)[expired.id])
    }

    @Test
    fun `counts the head coach of an activity and ignores people with no team, and inactive ones`() {
        val head = coach(today.plusDays(5))
        activityRepository.findBySeasonAndSportAndLevel("2026/2027", "Futsal", "PETIZES").first().let {
            it.coach = head
            activityRepository.saveAndFlush(it)
        }
        val unassigned = coach(today.plusDays(5))
        val inactive = coach(today.plusDays(5), active = false)
        putOnATeam(inactive)

        assertEquals(CcExpiryStatus.EXPIRING, teamStatuses(head)[head.id])
        assertEquals(emptyMap<UUID, CcExpiryStatus>(), teamStatuses(unassigned, inactive))
    }

    @Test
    fun `team CCs count in the badge and appear in their own section`() {
        // Expired relative to the real clock, so it is flagged whatever today's cutoff is.
        val before = adminNotificationService.getNotifications().badgeCount
        val member = coach(LocalDate.now().minusDays(1))
        putOnATeam(member)

        val notifications = adminNotificationService.getNotifications()

        assertEquals(before + 1, notifications.badgeCount)
        assertEquals(
            "EXPIRED",
            notifications.teamCcExpiry.items.first { it.coachId == member.id.toString() }.status,
        )
    }

    /** The main guardian of the athlete [athleteId], with [ccValidity] set. */
    private fun guardianOf(athleteId: UUID, ccValidity: LocalDate?): UUID {
        val parentId = athleteRepository.findById(athleteId).get().parent.id!!
        val parent = parentRepository.findById(parentId).get()
        parent.ccValidity = ccValidity
        return parentRepository.saveAndFlush(parent).id!!
    }

    private fun guardianStatuses(vararg ids: UUID): Map<UUID, CcExpiryStatus> =
        ccExpiryService.findExpiringGuardians(today).filter { it.parent.id in ids }
            .associate { it.parent.id!! to it.status }

    @Test
    fun `flags guardians of enrolled athletes, expired first, and ignores the rest`() {
        val expired = guardianOf(enroll(null), today.minusDays(3))
        val soon = guardianOf(enroll(null), today.plusDays(30))
        val later = guardianOf(enroll(null), today.plusDays(120))
        val none = guardianOf(enroll(null), null)

        assertEquals(
            mapOf(expired to CcExpiryStatus.EXPIRED, soon to CcExpiryStatus.EXPIRING),
            guardianStatuses(expired, soon, later, none),
        )
        val order = ccExpiryService.findExpiringGuardians(today).map { it.parent.id }.filter { it in setOf(expired, soon) }
        assertEquals(listOf(expired, soon), order)
    }

    @Test
    fun `ignores guardians whose athletes are all archived, flags those with no live enrollment`() {
        val archivedAthlete = enroll(null)
        val archived = guardianOf(archivedAthlete, today.plusDays(5))
        athleteRepository.findById(archivedAthlete).get().let {
            it.deletedAt = java.time.Instant.now()
            athleteRepository.saveAndFlush(it)
        }
        val cancelledAthlete = enroll(null)
        val cancelled = guardianOf(cancelledAthlete, today.plusDays(5))
        enrollmentRepository.findAll().filter { it.athlete.id == cancelledAthlete }.forEach {
            it.status = EnrollmentStatus.CANCELLED
            enrollmentRepository.saveAndFlush(it)
        }

        assertEquals(mapOf(cancelled to CcExpiryStatus.EXPIRING), guardianStatuses(archived, cancelled))
    }

    @Test
    fun `guardian CCs count in the badge and appear in their own section`() {
        val before = adminNotificationService.getNotifications().badgeCount
        val guardian = guardianOf(enroll(null), LocalDate.now().minusDays(1))

        val notifications = adminNotificationService.getNotifications()

        assertEquals(before + 1, notifications.badgeCount)
        assertEquals(
            "EXPIRED",
            notifications.guardianCcExpiry.items.first { it.parentId == guardian.toString() }.status,
        )
    }

    @Test
    fun `statusFor follows the bell's cutoff`() {
        assertEquals(CcExpiryStatus.EXPIRED, ccExpiryService.statusFor(today.minusDays(1), today))
        assertEquals(CcExpiryStatus.EXPIRING, ccExpiryService.statusFor(today.plusDays(59), today))
        assertEquals(null, ccExpiryService.statusFor(today.plusDays(60), today))
        assertEquals(null, ccExpiryService.statusFor(null, today))
    }
}
