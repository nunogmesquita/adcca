package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import java.util.Optional
import java.util.UUID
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
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AssociationSettingsRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.SeasonRepository

@ExtendWith(MockitoExtension::class)
class EnrollmentCancellationServiceTest {

    @InjectMocks
    private lateinit var service: EnrollmentCancellationService

    @Mock
    private lateinit var enrollmentRepository: EnrollmentRepository

    @Mock
    private lateinit var settingsRepository: AssociationSettingsRepository

    @Mock
    private lateinit var waitlistPromotionService: WaitlistPromotionService

    @Mock
    private lateinit var teamService: TeamService

    @Mock
    private lateinit var googleCalendarService: GoogleCalendarService

    @Mock
    private lateinit var googleCalendarProperties: GoogleCalendarProperties

    @Mock
    private lateinit var seasonRepository: SeasonRepository

    @Test
    fun `cancelling a confirmed enrollment frees a spot and promotes the waitlist`() {
        val enrollment = enrollment(EnrollmentStatus.ACTIVE)
        val activityId = enrollment.activity.id!!
        whenever(enrollmentRepository.save(any<Enrollment>())).thenAnswer { it.arguments[0] }
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.empty())

        service.cancel(enrollment)

        assertEquals(EnrollmentStatus.CANCELLED, enrollment.status)
        verify(waitlistPromotionService).promoteForActivity(eq(activityId))
    }

    @Test
    fun `cancelling a waitlisted enrollment does not promote`() {
        val enrollment = enrollment(EnrollmentStatus.WAITLISTED)
        whenever(enrollmentRepository.save(any<Enrollment>())).thenAnswer { it.arguments[0] }
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.empty())

        service.cancel(enrollment)

        assertEquals(EnrollmentStatus.CANCELLED, enrollment.status)
        verify(waitlistPromotionService, never()).promoteForActivity(any())
    }

    @Test
    fun `cancel is a no-op when already cancelled`() {
        val enrollment = enrollment(EnrollmentStatus.CANCELLED)

        service.cancel(enrollment)

        verify(enrollmentRepository, never()).save(any<Enrollment>())
        verify(waitlistPromotionService, never()).promoteForActivity(any())
    }

    @Test
    fun `cancelById throws when already cancelled`() {
        val enrollment = enrollment(EnrollmentStatus.CANCELLED)
        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))

        assertThrows(BadRequestException::class.java) { service.cancelById(enrollment.id!!) }
    }

    @Test
    fun `revokes team and season calendars when revokeCalendarOnCancel is true`() {
        val enrollment = enrollment(EnrollmentStatus.ACTIVE)
        val team = pt.adcca.model.Team(name = "Petizes", activity = enrollment.activity).apply {
            id = UUID.randomUUID()
            googleCalendarId = "team-cal-id"
        }
        val settings = pt.adcca.model.AssociationSettings().apply { revokeCalendarOnCancel = true }
        whenever(enrollmentRepository.save(any<Enrollment>())).thenAnswer { it.arguments[0] }
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.of(settings))
        whenever(googleCalendarProperties.calendarSports).thenReturn(listOf("Futsal"))
        whenever(teamService.getOrCreateDefaultTeam(enrollment.activity.id!!)).thenReturn(team)
        whenever(
            enrollmentRepository.countOtherActiveForParentInSeason(any(), eq("2026/2027"), any()),
        ).thenReturn(0L)
        whenever(seasonRepository.findByName("2026/2027")).thenReturn(
            Optional.of(pt.adcca.model.Season(name = "2026/2027").apply { googleCalendarId = "season-cal-id" }),
        )

        val email = enrollment.submission.parent.email
        service.cancel(enrollment)

        verify(googleCalendarService).revokeAccess("team-cal-id", email)
        verify(googleCalendarService).revokeAccess("season-cal-id", email)
    }

    @Test
    fun `does not revoke season calendar when parent still has an active enrollment in same season`() {
        val enrollment = enrollment(EnrollmentStatus.ACTIVE)
        val settings = pt.adcca.model.AssociationSettings().apply { revokeCalendarOnCancel = true }
        whenever(enrollmentRepository.save(any<Enrollment>())).thenAnswer { it.arguments[0] }
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.of(settings))
        whenever(googleCalendarProperties.calendarSports).thenReturn(emptyList())
        // Parent still has another active seat in the same season -> keep the season calendar.
        whenever(
            enrollmentRepository.countOtherActiveForParentInSeason(any(), eq("2026/2027"), any()),
        ).thenReturn(1L)

        service.cancel(enrollment)

        verify(googleCalendarService, never()).revokeAccess(any(), any())
    }

    @Test
    fun `does not revoke calendars when revokeCalendarOnCancel is false`() {
        val enrollment = enrollment(EnrollmentStatus.ACTIVE)
        val settings = pt.adcca.model.AssociationSettings().apply { revokeCalendarOnCancel = false }
        whenever(enrollmentRepository.save(any<Enrollment>())).thenAnswer { it.arguments[0] }
        whenever(settingsRepository.findById(1L)).thenReturn(Optional.of(settings))

        service.cancel(enrollment)

        verify(googleCalendarService, never()).revokeAccess(any(), any())
    }

    private fun enrollment(status: EnrollmentStatus): Enrollment {
        val parent = Parent(name = "P", email = "p${System.nanoTime()}@x.com", relation = ParentRelation.MAE)
            .apply { id = UUID.randomUUID() }
        val athlete = Athlete(name = "A", birthDate = LocalDate.of(2015, 1, 1), gender = Gender.M, parent = parent)
            .apply { id = UUID.randomUUID() }
        val activity = Activity(
            sport = "Futsal",
            level = "B",
            season = "2026/2027",
            price = BigDecimal("30.00"),
            location = "Pav",
        ).apply { id = UUID.randomUUID() }
        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = "2026/2027",
            consentCancel = true,
            consentData = true,
        )
        return Enrollment(submission = submission, athlete = athlete, activity = activity, status = status)
            .apply { id = UUID.randomUUID() }
    }
}
