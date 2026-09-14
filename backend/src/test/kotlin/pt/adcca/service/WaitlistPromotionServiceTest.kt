package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.Spy
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.eq
import org.mockito.kotlin.never
import org.mockito.kotlin.times
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.EnrollmentRepository
import java.math.BigDecimal
import java.time.LocalDate
import java.util.Optional
import java.util.UUID

@ExtendWith(MockitoExtension::class)
class WaitlistPromotionServiceTest {

    @InjectMocks
    private lateinit var service: WaitlistPromotionService

    @Mock
    private lateinit var enrollmentRepository: EnrollmentRepository

    @Mock
    private lateinit var activityRepository: ActivityRepository

    @Mock
    private lateinit var teamService: TeamService

    @Mock
    private lateinit var emailService: EmailService

    @Spy
    private var capacityHelper: CapacityHelper = CapacityHelper()

    private val activityId = UUID.randomUUID()

    private fun activity(maxAthletes: Int?): Activity = Activity(
        sport = "Futsal",
        level = "PETIZES",
        season = "2026/2027",
        price = BigDecimal("30.00"),
        location = "Pavilhão",
        maxAthletes = maxAthletes,
        waitlistEnabled = true,
    ).apply { id = activityId }

    private fun waitlistedEnrollment(name: String): Enrollment {
        val parent = Parent(name = "Parent $name", email = "$name@x.com", relation = ParentRelation.MAE)
            .apply { id = UUID.randomUUID() }
        val athlete = Athlete(name = name, birthDate = LocalDate.of(2015, 1, 1), gender = Gender.M, parent = parent)
            .apply { id = UUID.randomUUID() }
        val submission = EnrollmentSubmission(
            athlete = athlete, parent = parent, season = "2026/2027", consentCancel = true, consentData = true,
        ).apply { id = UUID.randomUUID() }
        return Enrollment(
            submission = submission,
            athlete = athlete,
            activity = activity(10),
            status = EnrollmentStatus.WAITLISTED,
        ).apply { id = UUID.randomUUID() }
    }

    @Test
    fun `promotes the oldest waitlisted athletes that fit the free spots`() {
        whenever(activityRepository.findById(activityId)).thenReturn(Optional.of(activity(maxAthletes = 10)))
        // 8 confirmed, max 10 -> 2 free spots
        whenever(enrollmentRepository.countByActivityIdAndStatus(activityId, EnrollmentStatus.ACTIVE)).thenReturn(8L)
        val w1 = waitlistedEnrollment("Ana")
        val w2 = waitlistedEnrollment("Bruno")
        val w3 = waitlistedEnrollment("Carlos")
        whenever(
            enrollmentRepository.findByActivityIdAndStatusOrderByCreatedAtAsc(activityId, EnrollmentStatus.WAITLISTED),
        ).thenReturn(listOf(w1, w2, w3))
        whenever(enrollmentRepository.save(any<Enrollment>())).thenAnswer { it.arguments[0] }

        val promoted = service.promoteForActivity(activityId)

        assertEquals(2, promoted)
        assertEquals(EnrollmentStatus.ACTIVE, w1.status)
        assertEquals(EnrollmentStatus.ACTIVE, w2.status)
        assertEquals(EnrollmentStatus.WAITLISTED, w3.status)
        verify(teamService, times(2)).assignAthleteToDefaultTeam(eq(activityId), any())
        verify(emailService, times(2)).sendWaitlistOpening(any(), any(), any(), any())
    }

    @Test
    fun `promotes nothing when no free spots`() {
        whenever(activityRepository.findById(activityId)).thenReturn(Optional.of(activity(maxAthletes = 10)))
        whenever(enrollmentRepository.countByActivityIdAndStatus(activityId, EnrollmentStatus.ACTIVE)).thenReturn(10L)

        val promoted = service.promoteForActivity(activityId)

        assertEquals(0, promoted)
        verify(emailService, never()).sendWaitlistOpening(any(), any(), any(), any())
    }

    @Test
    fun `promotes nothing when over capacity (never demotes)`() {
        whenever(activityRepository.findById(activityId)).thenReturn(Optional.of(activity(maxAthletes = 10)))
        whenever(enrollmentRepository.countByActivityIdAndStatus(activityId, EnrollmentStatus.ACTIVE)).thenReturn(13L)

        val promoted = service.promoteForActivity(activityId)

        assertEquals(0, promoted)
        verify(emailService, never()).sendWaitlistOpening(any(), any(), any(), any())
    }

    @Test
    fun `promotes all waitlisted when capacity is unlimited`() {
        whenever(activityRepository.findById(activityId)).thenReturn(Optional.of(activity(maxAthletes = null)))
        whenever(enrollmentRepository.countByActivityIdAndStatus(activityId, EnrollmentStatus.ACTIVE)).thenReturn(3L)
        val w1 = waitlistedEnrollment("Ana")
        val w2 = waitlistedEnrollment("Bruno")
        whenever(
            enrollmentRepository.findByActivityIdAndStatusOrderByCreatedAtAsc(activityId, EnrollmentStatus.WAITLISTED),
        ).thenReturn(listOf(w1, w2))
        whenever(enrollmentRepository.save(any<Enrollment>())).thenAnswer { it.arguments[0] }

        val promoted = service.promoteForActivity(activityId)

        assertEquals(2, promoted)
    }
}
