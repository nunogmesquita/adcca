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
import pt.adcca.error.BadRequestException
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.TeamAthleteRepository

@ExtendWith(MockitoExtension::class)
class EnrollmentCancellationServiceTest {

    @InjectMocks
    private lateinit var service: EnrollmentCancellationService

    @Mock
    private lateinit var enrollmentRepository: EnrollmentRepository

    @Mock
    private lateinit var waitlistPromotionService: WaitlistPromotionService

    @Mock
    private lateinit var teamAthleteRepository: TeamAthleteRepository

    @Test
    fun `cancelling the last enrollment in a sport takes the athlete off that sport's teams`() {
        val enrollment = enrollment(EnrollmentStatus.ACTIVE)
        val athleteId = enrollment.athlete.id!!
        whenever(enrollmentRepository.save(any<Enrollment>())).thenAnswer { it.arguments[0] }
        val seat = TeamAthlete(
            id = TeamAthleteId(teamId = UUID.randomUUID(), athleteId = athleteId),
            team = Team(name = "Petizes", activity = enrollment.activity),
            athlete = enrollment.athlete,
        )
        val other = TeamAthlete(
            id = TeamAthleteId(teamId = UUID.randomUUID(), athleteId = athleteId),
            team = Team(name = "Xadrez", activity = Activity(sport = "Xadrez", level = "X", season = enrollment.activity.season, price = BigDecimal.ONE, location = "Sala")),
            athlete = enrollment.athlete,
        )
        whenever(teamAthleteRepository.findByAthleteIdAndSeason(athleteId, enrollment.activity.season))
            .thenReturn(listOf(seat, other))

        service.cancel(enrollment)

        verify(teamAthleteRepository).deleteAll(listOf(seat))
    }

    @Test
    fun `another live enrollment in the same sport keeps the seats`() {
        val enrollment = enrollment(EnrollmentStatus.ACTIVE)
        val athleteId = enrollment.athlete.id!!
        whenever(enrollmentRepository.save(any<Enrollment>())).thenAnswer { it.arguments[0] }
        whenever(
            enrollmentRepository.findActiveAthleteIdsBySeasonAndSport(
                listOf(athleteId),
                enrollment.activity.season,
                enrollment.activity.sport,
            ),
        ).thenReturn(listOf(athleteId))

        service.cancel(enrollment)

        verify(teamAthleteRepository, never()).deleteAll(any<Iterable<TeamAthlete>>())
    }

    @Test
    fun `cancelling a confirmed enrollment frees a spot and promotes the waitlist`() {
        val enrollment = enrollment(EnrollmentStatus.ACTIVE)
        val activityId = enrollment.activity.id!!
        whenever(enrollmentRepository.save(any<Enrollment>())).thenAnswer { it.arguments[0] }

        service.cancel(enrollment)

        assertEquals(EnrollmentStatus.CANCELLED, enrollment.status)
        org.junit.jupiter.api.Assertions.assertNotNull(enrollment.cancelledAt)
        org.junit.jupiter.api.Assertions.assertNull(enrollment.billingSettledAt)
        verify(waitlistPromotionService).promoteForActivity(eq(activityId))
    }

    @Test
    fun `cancelling a waitlisted enrollment does not promote`() {
        val enrollment = enrollment(EnrollmentStatus.WAITLISTED)
        whenever(enrollmentRepository.save(any<Enrollment>())).thenAnswer { it.arguments[0] }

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
