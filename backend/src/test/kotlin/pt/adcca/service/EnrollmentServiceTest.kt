package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.controller.dto.AthleteRequest
import pt.adcca.controller.dto.CreateEnrollmentRequest
import pt.adcca.controller.dto.ParentRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Level
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.Location
import pt.adcca.model.enums.ParentRelation
import pt.adcca.model.enums.Sport
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import java.math.BigDecimal
import java.time.LocalDate
import java.util.Optional
import java.util.UUID

class EnrollmentServiceTest {

    private val parentRepository: ParentRepository = mock()
    private val athleteRepository: AthleteRepository = mock()
    private val activityRepository: ActivityRepository = mock()
    private val enrollmentSubmissionRepository: EnrollmentSubmissionRepository = mock()
    private val cognitoService: CognitoService = mock()

    private val service = EnrollmentService(
        parentRepository = parentRepository,
        athleteRepository = athleteRepository,
        activityRepository = activityRepository,
        enrollmentSubmissionRepository = enrollmentSubmissionRepository,
        cognitoService = cognitoService,
    )

    private val validAthleteRequest = AthleteRequest(
        name = "João Silva",
        birthDate = LocalDate.of(2015, 3, 10),
        gender = "M",
        schoolYear = "ANO_6",
        isCaldinhasStudent = true,
    )

    private val validParentRequest = ParentRequest(
        name = "Maria Silva",
        email = "maria@example.com",
        phone = "912345678",
        relation = "MAE",
        whatsAppConsent = true,
    )

    private fun createValidRequest(activityIds: List<String> = listOf(UUID.randomUUID().toString())) =
        CreateEnrollmentRequest(
            athlete = validAthleteRequest,
            parent = validParentRequest,
            activityIds = activityIds,
            hasSibling = false,
            isCoachChild = false,
            consentCancel = true,
            consentData = true,
            consentImage = true,
        )

    private fun createActivity(id: UUID = UUID.randomUUID()): Activity {
        val level = Level(sport = Sport.FUTSAL, name = "Petizes", displayOrder = 1)
        val activity = Activity(
            code = "FUT1",
            sport = Sport.FUTSAL,
            level = level,
            season = "2026/2027",
            price = BigDecimal("27.00"),
            location = Location.PAVILHAO,
        )
        activity.id = id
        return activity
    }

    @Test
    fun `Should create enrollment successfully`() {
        // Given
        val activityId = UUID.randomUUID()
        val request = createValidRequest(listOf(activityId.toString()))
        val activity = createActivity(activityId)

        whenever(activityRepository.findAllById(listOf(activityId))).thenReturn(listOf(activity))
        whenever(parentRepository.findByEmail("maria@example.com")).thenReturn(Optional.empty())
        whenever(parentRepository.save(any<Parent>())).thenAnswer { it.arguments[0] }
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a -> a.id = UUID.randomUUID() }
        }
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s -> s.id = UUID.randomUUID() }
        }

        // When
        val response = service.createEnrollment(request)

        // Then
        assertNotNull(response.submissionId)
        assertEquals(1, response.enrollmentCount)
        assertEquals("João Silva", response.athleteName)
    }

    @Test
    fun `Should find existing parent by email and update data`() {
        // Given
        val activityId = UUID.randomUUID()
        val request = createValidRequest(listOf(activityId.toString()))
        val activity = createActivity(activityId)

        val existingParent = Parent(
            name = "Maria Old Name",
            email = "maria@example.com",
            phone = "910000000",
            relation = ParentRelation.PAI,
            whatsAppConsent = false,
        )
        existingParent.id = UUID.randomUUID()

        whenever(activityRepository.findAllById(listOf(activityId))).thenReturn(listOf(activity))
        whenever(parentRepository.findByEmail("maria@example.com")).thenReturn(Optional.of(existingParent))
        whenever(parentRepository.save(any<Parent>())).thenAnswer { it.arguments[0] }
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a -> a.id = UUID.randomUUID() }
        }
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s -> s.id = UUID.randomUUID() }
        }

        // When
        service.createEnrollment(request)

        // Then
        val parentCaptor = argumentCaptor<Parent>()
        verify(parentRepository).save(parentCaptor.capture())
        val savedParent = parentCaptor.firstValue
        assertEquals("Maria Silva", savedParent.name)
        assertEquals(ParentRelation.MAE, savedParent.relation)
        assertEquals(true, savedParent.whatsAppConsent)
    }

    @Test
    fun `Should throw BadRequestException when consents are not accepted`() {
        // Given
        val request = createValidRequest().copy(consentCancel = false)

        // When / Then
        assertThrows(BadRequestException::class.java) {
            service.createEnrollment(request)
        }
    }

    @Test
    fun `Should throw BadRequestException for invalid activity ID format`() {
        // Given
        val request = createValidRequest(listOf("not-a-uuid"))

        // When / Then
        assertThrows(BadRequestException::class.java) {
            service.createEnrollment(request)
        }
    }

    @Test
    fun `Should throw NotFoundException when activity does not exist`() {
        // Given
        val activityId = UUID.randomUUID()
        val request = createValidRequest(listOf(activityId.toString()))

        whenever(activityRepository.findAllById(listOf(activityId))).thenReturn(emptyList())

        // When / Then
        assertThrows(NotFoundException::class.java) {
            service.createEnrollment(request)
        }
    }

    @Test
    fun `Should create Cognito account after enrollment`() {
        // Given
        val activityId = UUID.randomUUID()
        val request = createValidRequest(listOf(activityId.toString()))
        val activity = createActivity(activityId)

        whenever(activityRepository.findAllById(listOf(activityId))).thenReturn(listOf(activity))
        whenever(parentRepository.findByEmail("maria@example.com")).thenReturn(Optional.empty())
        whenever(parentRepository.save(any<Parent>())).thenAnswer { it.arguments[0] }
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a -> a.id = UUID.randomUUID() }
        }
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s -> s.id = UUID.randomUUID() }
        }

        // When
        service.createEnrollment(request)

        // Then
        verify(cognitoService).createParentAccount(
            email = "maria@example.com",
            givenName = "Maria",
            familyName = "Silva",
        )
    }

    @Test
    fun `Should handle multiple activities in single enrollment`() {
        // Given
        val activityId1 = UUID.randomUUID()
        val activityId2 = UUID.randomUUID()
        val request = createValidRequest(listOf(activityId1.toString(), activityId2.toString()))
        val activity1 = createActivity(activityId1)
        val activity2 = createActivity(activityId2).also { it.code = "FUT2" }

        whenever(activityRepository.findAllById(listOf(activityId1, activityId2)))
            .thenReturn(listOf(activity1, activity2))
        whenever(parentRepository.findByEmail("maria@example.com")).thenReturn(Optional.empty())
        whenever(parentRepository.save(any<Parent>())).thenAnswer { it.arguments[0] }
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a -> a.id = UUID.randomUUID() }
        }
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s -> s.id = UUID.randomUUID() }
        }

        // When
        val response = service.createEnrollment(request)

        // Then
        assertEquals(2, response.enrollmentCount)
    }

    @Test
    fun `Should not call Cognito when consent data is not accepted`() {
        // Given
        val request = createValidRequest().copy(consentData = false)

        // When / Then
        assertThrows(BadRequestException::class.java) {
            service.createEnrollment(request)
        }
        verify(cognitoService, never()).createParentAccount(any(), any(), any())
    }
}
