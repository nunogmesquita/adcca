package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever
import pt.adcca.error.NotFoundException
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import java.time.Instant
import java.time.LocalDate
import java.util.Optional
import java.util.UUID

class ParentServiceTest {

    private val parentRepository: ParentRepository = mock()
    private val athleteRepository: AthleteRepository = mock()
    private val enrollmentSubmissionRepository: EnrollmentSubmissionRepository = mock()

    private val service = ParentService(
        parentRepository = parentRepository,
        athleteRepository = athleteRepository,
        enrollmentSubmissionRepository = enrollmentSubmissionRepository,
    )

    private fun createParent(name: String, email: String): Parent {
        val parent = Parent(
            name = name,
            email = email,
            phone = "912345678",
            nif = "123456789",
            relation = ParentRelation.MAE,
            whatsAppConsent = true,
        )
        parent.id = UUID.randomUUID()
        parent.createdAt = Instant.now()
        parent.updatedAt = Instant.now()
        return parent
    }

    private fun createAthlete(name: String, parent: Parent): Athlete {
        val athlete = Athlete(
            name = name,
            birthDate = LocalDate.of(2015, 5, 10),
            gender = Gender.M,
            schoolYear = "ANO_4",
            isCaldinhasStudent = true,
            parent = parent,
        )
        athlete.id = UUID.randomUUID()
        athlete.createdAt = Instant.now()
        athlete.updatedAt = Instant.now()
        return athlete
    }

    @Test
    fun `Should return all parents with athlete info`() {
        // Given
        val parent1 = createParent("Maria Silva", "maria@example.com")
        val parent2 = createParent("João Ferreira", "joao@example.com")
        val athlete1 = createAthlete("Tomás Silva", parent1)
        val athlete2 = createAthlete("Ana Silva", parent1)
        val athlete3 = createAthlete("Pedro Ferreira", parent2)

        whenever(parentRepository.findAll()).thenReturn(listOf(parent1, parent2))
        whenever(athleteRepository.findAll()).thenReturn(listOf(athlete1, athlete2, athlete3))

        // When
        val result = service.getParents()

        // Then
        assertEquals(2, result.size)

        val firstParent = result.find { it.email == "maria@example.com" }!!
        assertEquals("Maria Silva", firstParent.name)
        assertEquals(2, firstParent.athleteCount)
        assertEquals(listOf("Tomás Silva", "Ana Silva"), firstParent.athleteNames)
        assertEquals("MAE", firstParent.relation)

        val secondParent = result.find { it.email == "joao@example.com" }!!
        assertEquals("João Ferreira", secondParent.name)
        assertEquals(1, secondParent.athleteCount)
        assertEquals(listOf("Pedro Ferreira"), secondParent.athleteNames)
    }

    @Test
    fun `Should return empty list when no parents exist`() {
        // Given
        whenever(parentRepository.findAll()).thenReturn(emptyList())
        whenever(athleteRepository.findAll()).thenReturn(emptyList())

        // When
        val result = service.getParents()

        // Then
        assertEquals(0, result.size)
    }

    @Test
    fun `Should return parent detail by ID`() {
        // Given
        val parent = createParent("Maria Silva", "maria@example.com")
        val parentId = parent.id!!
        val athlete = createAthlete("Tomás Silva", parent)

        whenever(parentRepository.findById(parentId)).thenReturn(Optional.of(parent))
        whenever(athleteRepository.findByParentId(parentId)).thenReturn(listOf(athlete))
        whenever(enrollmentSubmissionRepository.findByAthleteId(athlete.id!!)).thenReturn(emptyList())

        // When
        val result = service.getParentById(parentId)

        // Then
        assertEquals("Maria Silva", result.name)
        assertEquals("maria@example.com", result.email)
        assertEquals("912345678", result.phone)
        assertEquals("123456789", result.nif)
        assertEquals("MAE", result.relation)
        assertEquals(true, result.whatsAppConsent)
        assertEquals(1, result.athletes.size)
        assertEquals("Tomás Silva", result.athletes[0].name)
    }

    @Test
    fun `Should return parent detail with athlete active sports`() {
        // Given
        val parent = createParent("Maria Silva", "maria@example.com")
        val parentId = parent.id!!
        val athlete = createAthlete("Tomás Silva", parent)

        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = "2026/2027",
            hasSibling = false,
            isCoachChild = false,
            consentCancel = true,
            consentData = true,
        )
        submission.id = UUID.randomUUID()
        submission.createdAt = Instant.now()
        submission.updatedAt = Instant.now()

        val enrollment = Enrollment(
            submission = submission,
            athlete = athlete,
            sport = "FUTSAL",
            levelGroup = "PETIZES",
        )
        enrollment.id = UUID.randomUUID()
        enrollment.createdAt = Instant.now()
        enrollment.updatedAt = Instant.now()
        submission.enrollments.add(enrollment)

        whenever(parentRepository.findById(parentId)).thenReturn(Optional.of(parent))
        whenever(athleteRepository.findByParentId(parentId)).thenReturn(listOf(athlete))
        whenever(enrollmentSubmissionRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(submission))

        // When
        val result = service.getParentById(parentId)

        // Then
        assertEquals(1, result.athletes.size)
        assertEquals(listOf("FUTSAL"), result.athletes[0].activeSports)
    }

    @Test
    fun `Should throw NotFoundException for unknown parent ID`() {
        // Given
        val unknownId = UUID.randomUUID()
        whenever(parentRepository.findById(unknownId)).thenReturn(Optional.empty())

        // When / Then
        assertThrows(NotFoundException::class.java) {
            service.getParentById(unknownId)
        }
    }

    @Test
    fun `Should return parent with no athletes`() {
        // Given
        val parent = createParent("Maria Silva", "maria@example.com")
        val parentId = parent.id!!

        whenever(parentRepository.findById(parentId)).thenReturn(Optional.of(parent))
        whenever(athleteRepository.findByParentId(parentId)).thenReturn(emptyList())

        // When
        val result = service.getParentById(parentId)

        // Then
        assertEquals("Maria Silva", result.name)
        assertEquals(0, result.athletes.size)
    }
}
