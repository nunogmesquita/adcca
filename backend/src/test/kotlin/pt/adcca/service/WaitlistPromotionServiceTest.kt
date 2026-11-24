package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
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
import pt.adcca.model.ColoniasEnrollment
import pt.adcca.model.ColoniasEnrollmentStatus
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.FeriasDesportivasEdition
import pt.adcca.model.FeriasDesportivasEnrollment
import pt.adcca.model.FeriasDesportivasEnrollmentStatus
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.EnrollmentRepository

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

    @Mock
    private lateinit var coloniasEnrollmentRepository: pt.adcca.repository.ColoniasEnrollmentRepository

    @Mock
    private lateinit var coloniasEditionRepository: pt.adcca.repository.ColoniasEditionRepository

    @Mock
    private lateinit var feriasEnrollmentRepository: pt.adcca.repository.FeriasDesportivasEnrollmentRepository

    @Mock
    private lateinit var feriasEditionRepository: pt.adcca.repository.FeriasDesportivasEditionRepository

    @Mock
    private lateinit var eventPublisher: org.springframework.context.ApplicationEventPublisher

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
        whenever(activityRepository.findByIdForUpdate(activityId)).thenReturn(activity(maxAthletes = 10))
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
        whenever(activityRepository.findByIdForUpdate(activityId)).thenReturn(activity(maxAthletes = 10))
        whenever(enrollmentRepository.countByActivityIdAndStatus(activityId, EnrollmentStatus.ACTIVE)).thenReturn(10L)

        val promoted = service.promoteForActivity(activityId)

        assertEquals(0, promoted)
        verify(emailService, never()).sendWaitlistOpening(any(), any(), any(), any())
    }

    @Test
    fun `promotes nothing when over capacity (never demotes)`() {
        whenever(activityRepository.findByIdForUpdate(activityId)).thenReturn(activity(maxAthletes = 10))
        whenever(enrollmentRepository.countByActivityIdAndStatus(activityId, EnrollmentStatus.ACTIVE)).thenReturn(13L)

        val promoted = service.promoteForActivity(activityId)

        assertEquals(0, promoted)
        verify(emailService, never()).sendWaitlistOpening(any(), any(), any(), any())
    }

    @Test
    fun `promotes all waitlisted when capacity is unlimited`() {
        whenever(activityRepository.findByIdForUpdate(activityId)).thenReturn(activity(maxAthletes = null))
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

    // --- Edition promotion ---

    @Test
    fun `promotes oldest waitlisted colonias enrollments that fit`() {
        val editionId = UUID.randomUUID()
        val edition = pt.adcca.model.ColoniasEdition(
            name = "Colónias",
            startDate = LocalDate.of(2026, 7, 1),
            endDate = LocalDate.of(2026, 7, 5),
            season = "2026/2027",
            price = BigDecimal("100.00"),
            maxCapacity = 10,
            waitlistEnabled = true,
        ).also { it.id = editionId }
        whenever(coloniasEditionRepository.findByIdForUpdate(editionId)).thenReturn(edition)
        whenever(
            coloniasEnrollmentRepository.countByEditionIdAndWaitlistedFalseAndStatusNot(
                editionId,
                ColoniasEnrollmentStatus.CANCELLED,
            ),
        ).thenReturn(9L)
        val parent = Parent(name = "P", email = "p@x.com", relation = ParentRelation.MAE)
            .also { it.id = UUID.randomUUID() }
        val w1 = ColoniasEnrollment(
            edition = edition, parent = parent, childName = "Ana", childBirthDate = LocalDate.of(2016, 1, 1),
            amount = BigDecimal("100.00"), billingMonth = "2026-07",
            status = ColoniasEnrollmentStatus.PENDING, waitlisted = true,
        ).also { it.id = UUID.randomUUID() }
        val w2 = ColoniasEnrollment(
            edition = edition, parent = parent, childName = "Bruno", childBirthDate = LocalDate.of(2016, 1, 1),
            amount = BigDecimal("100.00"), billingMonth = "2026-07",
            status = ColoniasEnrollmentStatus.PENDING, waitlisted = true,
        ).also { it.id = UUID.randomUUID() }
        whenever(coloniasEnrollmentRepository.findByEditionIdAndWaitlistedTrueOrderByCreatedAtAsc(editionId))
            .thenReturn(listOf(w1, w2))
        whenever(coloniasEnrollmentRepository.save(any<ColoniasEnrollment>())).thenAnswer { it.arguments[0] }

        val promoted = service.promoteForColoniasEdition(editionId)

        assertEquals(1, promoted)
        assertFalse(w1.waitlisted)
        org.junit.jupiter.api.Assertions.assertTrue(w2.waitlisted)
        verify(emailService).sendEditionWaitlistOpening(any(), any(), any(), any())
    }

    @Test
    fun `a cancelled waitlisted colonias place is skipped, not promoted`() {
        val editionId = UUID.randomUUID()
        val edition = pt.adcca.model.ColoniasEdition(
            name = "Colónias",
            startDate = LocalDate.of(2026, 7, 1),
            endDate = LocalDate.of(2026, 7, 5),
            season = "2026/2027",
            price = BigDecimal("100.00"),
            maxCapacity = 10,
            waitlistEnabled = true,
        ).also { it.id = editionId }
        whenever(coloniasEditionRepository.findByIdForUpdate(editionId)).thenReturn(edition)
        whenever(
            coloniasEnrollmentRepository.countByEditionIdAndWaitlistedFalseAndStatusNot(
                editionId,
                ColoniasEnrollmentStatus.CANCELLED,
            ),
        ).thenReturn(9L)
        val parent = Parent(name = "P", email = "p@x.com", relation = ParentRelation.MAE)
            .also { it.id = UUID.randomUUID() }
        val w1 = ColoniasEnrollment(
            edition = edition, parent = parent, childName = "Ana", childBirthDate = LocalDate.of(2016, 1, 1),
            amount = BigDecimal("100.00"), billingMonth = "2026-07",
            status = ColoniasEnrollmentStatus.CANCELLED, waitlisted = true,
        ).also { it.id = UUID.randomUUID() }
        val w2 = ColoniasEnrollment(
            edition = edition, parent = parent, childName = "Bruno", childBirthDate = LocalDate.of(2016, 1, 1),
            amount = BigDecimal("100.00"), billingMonth = "2026-07",
            status = ColoniasEnrollmentStatus.PENDING, waitlisted = true,
        ).also { it.id = UUID.randomUUID() }
        whenever(coloniasEnrollmentRepository.findByEditionIdAndWaitlistedTrueOrderByCreatedAtAsc(editionId))
            .thenReturn(listOf(w1, w2))
        whenever(coloniasEnrollmentRepository.save(any<ColoniasEnrollment>())).thenAnswer { it.arguments[0] }

        val promoted = service.promoteForColoniasEdition(editionId)

        assertEquals(1, promoted)
        // The cancelled family is not told a place opened; the next real one gets it.
        assertEquals(true, w1.waitlisted)
        assertFalse(w2.waitlisted)
        verify(emailService).sendEditionWaitlistOpening(any(), any(), org.mockito.kotlin.eq("Bruno"), any())
    }

    @Test
    fun `promotes oldest waitlisted ferias enrollments that fit`() {
        val editionId = UUID.randomUUID()
        val edition = FeriasDesportivasEdition(
            name = "Férias",
            type = pt.adcca.model.FeriasDesportivasType.SUMMER,
            startDate = LocalDate.of(2026, 7, 1),
            endDate = LocalDate.of(2026, 7, 15),
            season = "2026/2027",
            maxCapacity = 10,
            waitlistEnabled = true,
        ).also { it.id = editionId }
        whenever(feriasEditionRepository.findByIdForUpdate(editionId)).thenReturn(edition)
        whenever(
            feriasEnrollmentRepository.countByEditionIdAndWaitlistedFalseAndStatusNot(
                editionId,
                FeriasDesportivasEnrollmentStatus.CANCELLED,
            ),
        ).thenReturn(8L)
        val parent = Parent(name = "P", email = "p@x.com", relation = ParentRelation.MAE)
            .also { it.id = UUID.randomUUID() }
        val w1 = FeriasDesportivasEnrollment(
            edition = edition, parent = parent, childName = "Ana", childBirthDate = LocalDate.of(2016, 1, 1),
            isAdccaAthlete = true, selectedTiers = emptyList(), totalAmount = BigDecimal("50.00"),
            billingMonth = "2026-07", status = FeriasDesportivasEnrollmentStatus.PENDING, waitlisted = true,
        ).also { it.id = UUID.randomUUID() }
        whenever(feriasEnrollmentRepository.findByEditionIdAndWaitlistedTrueOrderByCreatedAtAsc(editionId))
            .thenReturn(listOf(w1))
        whenever(feriasEnrollmentRepository.save(any<FeriasDesportivasEnrollment>())).thenAnswer { it.arguments[0] }

        val promoted = service.promoteForFeriasEdition(editionId)

        assertEquals(1, promoted)
        assertFalse(w1.waitlisted)
        verify(emailService).sendEditionWaitlistOpening(any(), any(), any(), any())
    }
}
