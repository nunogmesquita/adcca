package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.eq
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.config.GoogleCalendarProperties
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AssociationSettingsRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.SportRepository
import java.math.BigDecimal
import java.time.LocalDate
import java.util.Optional
import java.util.UUID

@ExtendWith(MockitoExtension::class)
class AdminEnrollmentCancelTest {

    @InjectMocks
    private lateinit var service: AdminEnrollmentService

    @Mock
    private lateinit var enrollmentSubmissionRepository: EnrollmentSubmissionRepository

    @Mock
    private lateinit var activityRepository: ActivityRepository

    @Mock
    private lateinit var athleteRepository: AthleteRepository

    @Mock
    private lateinit var parentRepository: ParentRepository

    @Mock
    private lateinit var sportRepository: SportRepository

    @Mock
    private lateinit var parentService: ParentService

    @Mock
    private lateinit var teamService: TeamService

    @Mock
    private lateinit var googleCalendarService: GoogleCalendarService

    @Mock
    private lateinit var googleCalendarProperties: GoogleCalendarProperties

    @Mock
    private lateinit var settingsRepository: AssociationSettingsRepository

    @Mock
    private lateinit var enrollmentRepository: EnrollmentRepository

    @Mock
    private lateinit var seasonRepository: SeasonRepository

    @org.mockito.Spy
    private var capacityHelper: CapacityHelper = CapacityHelper()

    @Mock
    private lateinit var waitlistPromotionService: WaitlistPromotionService

    @Test
    fun `cancelEnrollment sets status to CANCELLED`() {
        val enrollment = createEnrollment()
        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(enrollmentRepository.save(any<Enrollment>())).thenAnswer { it.arguments[0] }
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.of(AssociationSettings()))

        service.cancelEnrollment(enrollment.id!!)

        assertEquals(EnrollmentStatus.CANCELLED, enrollment.status)
        verify(enrollmentRepository).save(enrollment)
    }

    @Test
    fun `cancelEnrollment promotes from waitlist when a confirmed spot is freed`() {
        val enrollment = createEnrollment(status = EnrollmentStatus.ACTIVE)
        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(enrollmentRepository.save(any<Enrollment>())).thenAnswer { it.arguments[0] }
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.of(AssociationSettings()))

        service.cancelEnrollment(enrollment.id!!)

        verify(waitlistPromotionService).promoteForActivity(enrollment.activity.id!!)
    }

    @Test
    fun `cancelEnrollment does NOT promote when a waitlisted enrollment is cancelled`() {
        val enrollment = createEnrollment(status = EnrollmentStatus.WAITLISTED)
        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(enrollmentRepository.save(any<Enrollment>())).thenAnswer { it.arguments[0] }
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.of(AssociationSettings()))

        service.cancelEnrollment(enrollment.id!!)

        verify(waitlistPromotionService, never()).promoteForActivity(any())
    }

    @Test
    fun `cancelEnrollment throws when already cancelled`() {
        val enrollment = createEnrollment(status = EnrollmentStatus.CANCELLED)
        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))

        assertThrows(BadRequestException::class.java) {
            service.cancelEnrollment(enrollment.id!!)
        }
    }

    @Test
    fun `cancelEnrollment throws NotFoundException for unknown id`() {
        val id = UUID.randomUUID()
        whenever(enrollmentRepository.findById(id)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.cancelEnrollment(id)
        }
    }

    @Test
    fun `cancelEnrollment revokes team calendar when revokeCalendarOnCancel is true`() {
        val enrollment = createEnrollment(sport = "Futsal")
        val team = Team(name = "Petizes", activity = enrollment.activity).apply {
            id = UUID.randomUUID()
            googleCalendarId = "team-cal-id"
        }
        val settings = AssociationSettings().apply { revokeCalendarOnCancel = true }

        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(enrollmentRepository.save(any<Enrollment>())).thenAnswer { it.arguments[0] }
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.of(settings))
        whenever(googleCalendarProperties.calendarSports).thenReturn(listOf("Futsal", "Voleibol"))
        whenever(teamService.getOrCreateDefaultTeam(enrollment.activity.id!!)).thenReturn(team)
        whenever(enrollmentRepository.findAll()).thenReturn(emptyList())
        whenever(seasonRepository.findByName("2026/2027")).thenReturn(
            Optional.of(Season(name = "2026/2027").apply { googleCalendarId = "season-cal-id" }),
        )

        service.cancelEnrollment(enrollment.id!!)

        verify(googleCalendarService).revokeAccess("team-cal-id", "parent@example.com")
        verify(googleCalendarService).revokeAccess("season-cal-id", "parent@example.com")
    }

    @Test
    fun `cancelEnrollment does NOT revoke when revokeCalendarOnCancel is false`() {
        val enrollment = createEnrollment(sport = "Futsal")
        val settings = AssociationSettings().apply { revokeCalendarOnCancel = false }

        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(enrollmentRepository.save(any<Enrollment>())).thenAnswer { it.arguments[0] }
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.of(settings))

        service.cancelEnrollment(enrollment.id!!)

        verify(googleCalendarService, never()).revokeAccess(any(), any())
    }

    @Test
    fun `cancelEnrollment does NOT revoke season calendar when parent has other active enrollments`() {
        val enrollment = createEnrollment(sport = "Futsal")
        val otherEnrollment = createEnrollment(sport = "Voleibol").apply {
            id = UUID.randomUUID()
        }
        // Same parent
        val team = Team(name = "Petizes", activity = enrollment.activity).apply {
            id = UUID.randomUUID()
            googleCalendarId = "team-cal-id"
        }
        val settings = AssociationSettings().apply { revokeCalendarOnCancel = true }

        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(enrollmentRepository.save(any<Enrollment>())).thenAnswer { it.arguments[0] }
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.of(settings))
        whenever(googleCalendarProperties.calendarSports).thenReturn(listOf("Futsal", "Voleibol"))
        whenever(teamService.getOrCreateDefaultTeam(enrollment.activity.id!!)).thenReturn(team)
        whenever(enrollmentRepository.findAll()).thenReturn(listOf(enrollment, otherEnrollment))

        service.cancelEnrollment(enrollment.id!!)

        // Team calendar revoked
        verify(googleCalendarService).revokeAccess("team-cal-id", "parent@example.com")
        // Season calendar NOT revoked (other active enrollment exists)
        verify(googleCalendarService, never()).revokeAccess(eq("season-cal-id"), any())
    }

    private fun createEnrollment(
        sport: String = "Futsal",
        status: EnrollmentStatus = EnrollmentStatus.ACTIVE,
    ): Enrollment {
        val parent = Parent(
            name = "Test Parent",
            email = "parent@example.com",
            relation = ParentRelation.MAE,
        ).apply { id = UUID.randomUUID() }

        val athlete = Athlete(
            name = "Test Athlete",
            birthDate = LocalDate.of(2015, 1, 1),
            gender = Gender.M,
            parent = parent,
        ).apply { id = UUID.randomUUID() }

        val activity = Activity(
            sport = sport,
            level = "PETIZES",
            season = "2026/2027",
            price = BigDecimal("30.00"),
            location = "Pavilhão",
        ).apply { id = UUID.randomUUID() }

        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = "2026/2027",
            consentCancel = true,
            consentData = true,
        ).apply { id = UUID.randomUUID() }

        return Enrollment(
            submission = submission,
            athlete = athlete,
            activity = activity,
            status = status,
        ).apply { id = UUID.randomUUID() }
    }
}
