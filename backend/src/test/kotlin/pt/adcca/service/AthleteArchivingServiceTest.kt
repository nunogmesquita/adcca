package pt.adcca.service

import java.math.BigDecimal
import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.Spy
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.eq
import org.mockito.kotlin.isNull
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.TestClock
import pt.adcca.model.Activity
import pt.adcca.model.ArchivedReason
import pt.adcca.model.Athlete
import pt.adcca.model.AthleteEventType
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
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamAthleteRepository

@ExtendWith(MockitoExtension::class)
class AthleteArchivingServiceTest {

    @Mock
    private lateinit var duplicateCheck: pt.adcca.service.identity.DuplicateCheck

    @Mock
    private lateinit var duplicateReviewService: pt.adcca.service.identity.DuplicateReviewService

    @Spy
    private var clock: Clock = TestClock()

    @InjectMocks
    private lateinit var service: AthleteArchivingService

    @Mock
    private lateinit var athleteRepository: AthleteRepository

    @Mock
    private lateinit var enrollmentRepository: EnrollmentRepository

    @Mock
    private lateinit var parentRepository: ParentRepository

    @Mock
    private lateinit var seasonRepository: SeasonRepository

    @Mock
    private lateinit var teamAthleteRepository: TeamAthleteRepository

    @Mock
    private lateinit var athleteEventService: AthleteEventService

    @Mock
    private lateinit var coGuardianRepository: pt.adcca.repository.AthleteCoGuardianRepository

    private val season = "2026/2027"

    @Test
    fun `hasLiveEnrollment true when active or waitlisted enrollment exists`() {
        val athlete = athlete()
        whenever(enrollmentRepository.findActiveOrWaitlistedByAthleteIdAndSeason(athlete.id!!, season))
            .thenReturn(listOf(enrollment(athlete, EnrollmentStatus.WAITLISTED)))

        assertTrue(service.hasLiveEnrollment(athlete.id!!, season))
    }

    @Test
    fun `hasLiveEnrollment false when none remain`() {
        val athlete = athlete()
        whenever(enrollmentRepository.findActiveOrWaitlistedByAthleteIdAndSeason(athlete.id!!, season))
            .thenReturn(emptyList())

        assertFalse(service.hasLiveEnrollment(athlete.id!!, season))
    }

    @Test
    fun `archive sets deletedAt`() {
        val athlete = athlete()
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer { it.arguments[0] }

        service.archive(athlete.id!!)

        assertNotNull(athlete.deletedAt)
    }

    @Test
    fun `archive records why the athlete was archived, and restore forgets it`() {
        val athlete = athlete()
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer { it.arguments[0] }

        service.archive(athlete.id!!, ArchivedReason.PARENT_REMOVED_ACTIVITIES)
        assertEquals(ArchivedReason.PARENT_REMOVED_ACTIVITIES, athlete.archivedReason)

        service.restore(athlete.id!!)
        assertNull(athlete.archivedReason)
    }

    @Test
    fun `an archive without a reason records that no live enrollment is left`() {
        val athlete = athlete()
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer { it.arguments[0] }

        service.syncArchiveState(athlete.id!!, season)

        assertEquals(ArchivedReason.NO_LIVE_ENROLLMENTS, athlete.archivedReason)
        verify(athleteEventService).record(
            eq(athlete.id!!), eq(AthleteEventType.ARCHIVED), eq(ArchivedReason.NO_LIVE_ENROLLMENTS), isNull(), isNull(),
        )
    }

    @Test
    fun `archiving the parent's last active athlete archives the parent`() {
        val athlete = athlete()
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer { it.arguments[0] }
        whenever(athleteRepository.existsByParentIdAndDeletedAtIsNull(athlete.parent.id!!)).thenReturn(false)

        service.archive(athlete.id!!, ArchivedReason.ADMIN_ARCHIVED)

        assertNotNull(athlete.parent.deletedAt)
        verify(parentRepository).save(athlete.parent)
    }

    @Test
    fun `the parent stays active while another athlete is active`() {
        val athlete = athlete()
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer { it.arguments[0] }
        whenever(athleteRepository.existsByParentIdAndDeletedAtIsNull(athlete.parent.id!!)).thenReturn(true)

        service.archive(athlete.id!!, ArchivedReason.ADMIN_ARCHIVED)

        assertNull(athlete.parent.deletedAt)
        verify(parentRepository, never()).save(any())
    }

    @Test
    fun `restoring an athlete restores its archived parent and logs it`() {
        val athlete = athlete().apply { deletedAt = Instant.now() }
        athlete.parent.deletedAt = Instant.now()
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer { it.arguments[0] }

        service.restore(athlete.id!!, actor = "parent:p@x.com")

        assertNull(athlete.parent.deletedAt)
        verify(athleteEventService).record(
            eq(athlete.id!!), eq(AthleteEventType.RESTORED), isNull(), isNull(), eq("parent:p@x.com"),
        )
    }

    @Test
    fun `archive takes the athlete off the active season's teams`() {
        val athlete = athlete()
        val team = Team(name = "A", activity = Activity(sport = "Futsal", level = "B", season = season, price = BigDecimal.TEN, location = "Pav"))
        val seat = TeamAthlete(id = TeamAthleteId(UUID.randomUUID(), athlete.id!!), team = team, athlete = athlete)
        team.teamAthletes.add(seat)
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer { it.arguments[0] }
        whenever(seasonRepository.findByIsActiveTrue()).thenReturn(Optional.of(Season(name = season, isActive = true)))
        whenever(teamAthleteRepository.findByAthleteIdAndSeason(athlete.id!!, season)).thenReturn(listOf(seat))

        service.archive(athlete.id!!, ArchivedReason.ADMIN_ARCHIVED)

        verify(teamAthleteRepository).deleteAll(listOf(seat))
        assertTrue(team.teamAthletes.isEmpty())
    }

    @Test
    fun `restore clears deletedAt`() {
        val athlete = athlete().apply { deletedAt = Instant.now() }
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer { it.arguments[0] }

        service.restore(athlete.id!!)

        assertNull(athlete.deletedAt)
    }

    @Test
    fun `syncArchiveState archives when no live enrollment`() {
        val athlete = athlete()
        whenever(enrollmentRepository.findActiveOrWaitlistedByAthleteIdAndSeason(athlete.id!!, season))
            .thenReturn(emptyList())
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer { it.arguments[0] }

        service.syncArchiveState(athlete.id!!, season)

        assertNotNull(athlete.deletedAt)
    }

    @Test
    fun `syncArchiveState restores when a live enrollment exists`() {
        val athlete = athlete().apply { deletedAt = Instant.now() }
        whenever(enrollmentRepository.findActiveOrWaitlistedByAthleteIdAndSeason(athlete.id!!, season))
            .thenReturn(listOf(enrollment(athlete, EnrollmentStatus.ACTIVE)))
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer { it.arguments[0] }

        service.syncArchiveState(athlete.id!!, season)

        assertNull(athlete.deletedAt)
    }

    @Test
    fun `archive is a no-op when already archived`() {
        val already = Instant.now()
        val athlete = athlete().apply { deletedAt = already }
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))

        service.archive(athlete.id!!)

        assertEquals(already, athlete.deletedAt)
        verify(athleteRepository, never()).save(any<Athlete>())
    }

    private fun athlete(): Athlete {
        val parent = Parent(name = "P", email = "p${System.nanoTime()}@x.com", relation = ParentRelation.MAE)
            .apply { id = UUID.randomUUID() }
        return Athlete(name = "A", birthDate = LocalDate.of(2015, 1, 1), gender = Gender.M, parent = parent)
            .apply { id = UUID.randomUUID() }
    }

    private fun enrollment(athlete: Athlete, status: EnrollmentStatus): Enrollment {
        val activity = Activity(
            sport = "Futsal",
            level = "B",
            season = season,
            price = BigDecimal("30.00"),
            location = "Pav",
        ).apply { id = UUID.randomUUID() }
        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = athlete.parent,
            season = season,
            consentCancel = true,
            consentData = true,
        )
        return Enrollment(submission = submission, athlete = athlete, activity = activity, status = status)
    }
}
