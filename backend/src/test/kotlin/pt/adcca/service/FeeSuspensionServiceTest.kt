package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.FeeSuspension
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.FeeSuspensionRepository
import pt.adcca.repository.ParentRepository
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.Optional
import java.util.UUID

@ExtendWith(MockitoExtension::class)
class FeeSuspensionServiceTest {

    @InjectMocks
    private lateinit var service: FeeSuspensionService

    @Mock
    private lateinit var feeSuspensionRepository: FeeSuspensionRepository

    @Mock
    private lateinit var parentRepository: ParentRepository

    @Mock
    private lateinit var athleteRepository: AthleteRepository

    @Mock
    private lateinit var enrollmentRepository: EnrollmentRepository

    private fun createParent(): Parent {
        val parent = Parent(
            name = "Maria Silva",
            email = "maria@example.com",
            relation = ParentRelation.MAE,
        )
        parent.id = UUID.randomUUID()
        parent.createdAt = Instant.now()
        parent.updatedAt = Instant.now()
        return parent
    }

    private fun createAthlete(parent: Parent): Athlete {
        val athlete = Athlete(
            name = "Tomás",
            birthDate = LocalDate.of(2015, 5, 10),
            gender = Gender.M,
            isCaldinhasStudent = true,
            parent = parent,
        )
        athlete.id = UUID.randomUUID()
        athlete.createdAt = Instant.now()
        athlete.updatedAt = Instant.now()
        return athlete
    }

    private fun createEnrollment(athlete: Athlete, parent: Parent): Enrollment {
        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = "2026/2027",
            consentCancel = true,
            consentData = true,
        )
        submission.id = UUID.randomUUID()
        submission.createdAt = Instant.now()
        submission.updatedAt = Instant.now()

        val activity = Activity(
            sport = "Futsal",
            level = "PETIZES",
            season = "2026/2027",
            price = BigDecimal("30.00"),
            location = "Pavilhão",
        )
        activity.id = UUID.randomUUID()

        val enrollment = Enrollment(
            submission = submission,
            athlete = athlete,
            activity = activity,
        )
        enrollment.id = UUID.randomUUID()
        enrollment.createdAt = Instant.now()
        enrollment.updatedAt = Instant.now()
        return enrollment
    }

    @Test
    fun `createForParent saves suspension`() {
        val parent = createParent()
        whenever(parentRepository.findById(parent.id!!)).thenReturn(Optional.of(parent))
        whenever(feeSuspensionRepository.save(any<FeeSuspension>())).thenAnswer { it.arguments[0] }

        val result = service.createForParent(
            parentId = parent.id!!,
            startDate = LocalDate.of(2026, 10, 1),
            endDate = null,
            reason = "Dificuldades financeiras",
        )

        assertEquals(parent, result.parent)
        assertEquals(LocalDate.of(2026, 10, 1), result.startDate)
        assertEquals(null, result.endDate)
        assertEquals("Dificuldades financeiras", result.reason)
        verify(feeSuspensionRepository).save(any<FeeSuspension>())
    }

    @Test
    fun `createForAthlete saves suspension`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(feeSuspensionRepository.save(any<FeeSuspension>())).thenAnswer { it.arguments[0] }

        val result = service.createForAthlete(
            athleteId = athlete.id!!,
            startDate = LocalDate.of(2026, 10, 1),
            endDate = LocalDate.of(2026, 12, 31),
            reason = "Lesão",
        )

        assertEquals(athlete, result.athlete)
        assertEquals(LocalDate.of(2026, 12, 31), result.endDate)
    }

    @Test
    fun `createForEnrollment saves suspension`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val enrollment = createEnrollment(athlete, parent)
        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(feeSuspensionRepository.save(any<FeeSuspension>())).thenAnswer { it.arguments[0] }

        val result = service.createForEnrollment(
            enrollmentId = enrollment.id!!,
            startDate = LocalDate.of(2026, 11, 1),
            endDate = null,
            reason = "Atividade suspensa",
        )

        assertEquals(enrollment, result.enrollment)
    }

    @Test
    fun `createForParent throws when parent not found`() {
        val unknownId = UUID.randomUUID()
        whenever(parentRepository.findById(unknownId)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.createForParent(unknownId, LocalDate.now(), null, "Reason")
        }
    }

    @Test
    fun `createForParent throws when endDate before startDate`() {
        val parent = createParent()
        whenever(parentRepository.findById(parent.id!!)).thenReturn(Optional.of(parent))

        assertThrows(BadRequestException::class.java) {
            service.createForParent(
                parentId = parent.id!!,
                startDate = LocalDate.of(2026, 12, 1),
                endDate = LocalDate.of(2026, 10, 1),
                reason = "Invalid",
            )
        }
    }

    @Test
    fun `endSuspension sets endDate`() {
        val suspension = FeeSuspension(
            parent = createParent(),
            startDate = LocalDate.of(2026, 10, 1),
            reason = "Test",
        )
        suspension.id = UUID.randomUUID()

        whenever(feeSuspensionRepository.findById(suspension.id!!)).thenReturn(Optional.of(suspension))
        whenever(feeSuspensionRepository.save(any<FeeSuspension>())).thenAnswer { it.arguments[0] }

        service.endSuspension(suspension.id!!, LocalDate.of(2026, 11, 30))

        assertEquals(LocalDate.of(2026, 11, 30), suspension.endDate)
    }

    @Test
    fun `endSuspension throws when not found`() {
        val unknownId = UUID.randomUUID()
        whenever(feeSuspensionRepository.findById(unknownId)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.endSuspension(unknownId)
        }
    }

    @Test
    fun `deleteSuspension removes it`() {
        val id = UUID.randomUUID()
        whenever(feeSuspensionRepository.existsById(id)).thenReturn(true)

        service.deleteSuspension(id)

        verify(feeSuspensionRepository).deleteById(id)
    }

    @Test
    fun `deleteSuspension throws when not found`() {
        val id = UUID.randomUUID()
        whenever(feeSuspensionRepository.existsById(id)).thenReturn(false)

        assertThrows(NotFoundException::class.java) {
            service.deleteSuspension(id)
        }
    }

    @Test
    fun `isParentSuspended returns true when active suspension exists`() {
        val parentId = UUID.randomUUID()
        val date = LocalDate.of(2026, 11, 15)
        val suspension = FeeSuspension(
            parent = createParent(),
            startDate = LocalDate.of(2026, 10, 1),
            reason = "Active",
        )
        whenever(feeSuspensionRepository.findActiveByParentId(parentId, date)).thenReturn(listOf(suspension))

        assertTrue(service.isParentSuspended(parentId, date))
    }

    @Test
    fun `isParentSuspended returns false when no active suspension`() {
        val parentId = UUID.randomUUID()
        val date = LocalDate.of(2026, 11, 15)
        whenever(feeSuspensionRepository.findActiveByParentId(parentId, date)).thenReturn(emptyList())

        assertFalse(service.isParentSuspended(parentId, date))
    }

    @Test
    fun `isAthleteSuspended delegates to repository`() {
        val athleteId = UUID.randomUUID()
        val date = LocalDate.now()
        whenever(feeSuspensionRepository.findActiveByAthleteId(athleteId, date)).thenReturn(emptyList())

        assertFalse(service.isAthleteSuspended(athleteId, date))
    }

    @Test
    fun `isEnrollmentSuspended delegates to repository`() {
        val enrollmentId = UUID.randomUUID()
        val date = LocalDate.now()
        val suspension = FeeSuspension(
            enrollment = createEnrollment(createAthlete(createParent()), createParent()),
            startDate = LocalDate.of(2026, 1, 1),
            reason = "Suspended",
        )
        whenever(feeSuspensionRepository.findActiveByEnrollmentId(enrollmentId, date))
            .thenReturn(listOf(suspension))

        assertTrue(service.isEnrollmentSuspended(enrollmentId, date))
    }
}
