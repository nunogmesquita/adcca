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
import pt.adcca.controller.dto.ActivitySelectionRequest
import pt.adcca.controller.dto.AthleteRequest
import pt.adcca.controller.dto.CreateEnrollmentRequest
import pt.adcca.controller.dto.ParentRequest
import pt.adcca.error.BadRequestException
import pt.adcca.model.Athlete
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import java.time.LocalDate
import java.util.Optional
import java.util.UUID
import pt.adcca.repository.ActivityRepository

class EnrollmentServiceTest {

    private val parentRepository: ParentRepository = mock()
    private val athleteRepository: AthleteRepository = mock()
    private val enrollmentSubmissionRepository: EnrollmentSubmissionRepository = mock()
    private val cognitoService: CognitoService = mock()
    private val seasonRepository: SeasonRepository = mock()
    private val activityRepository: ActivityRepository = mock()

    private val service = EnrollmentService(
        parentRepository = parentRepository,
        athleteRepository = athleteRepository,
        enrollmentSubmissionRepository = enrollmentSubmissionRepository,
        cognitoService = cognitoService,
        seasonRepository = seasonRepository,
        activityRepository = activityRepository,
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

    private fun createValidRequest(
        selections: List<ActivitySelectionRequest> = listOf(
            ActivitySelectionRequest(sport = "FUTSAL", levelGroup = "PETIZES"),
        ),
    ) = CreateEnrollmentRequest(
        athlete = validAthleteRequest,
        parent = validParentRequest,
        selections = selections,
        hasSibling = false,
        isCoachChild = false,
        consentCancel = true,
        consentData = true,
        consentImage = true,
    )

    private fun mockActiveSeason() {
        val season = Season(name = "2026/2027", isActive = true)
        season.id = UUID.randomUUID()
        whenever(seasonRepository.findByIsActiveTrue()).thenReturn(Optional.of(season))
    }

    @Test
    fun `Should create enrollment successfully`() {
        // Given
        mockActiveSeason()
        val request = createValidRequest()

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
        mockActiveSeason()
        val request = createValidRequest()

        val existingParent = Parent(
            name = "Maria Old Name",
            email = "maria@example.com",
            phone = "910000000",
            relation = ParentRelation.PAI,
            whatsAppConsent = false,
        )
        existingParent.id = UUID.randomUUID()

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
    fun `Should create enrollment with any sport string`() {
        // Given - sport is now a free string, no enum validation
        mockActiveSeason()
        val request = createValidRequest(
            selections = listOf(ActivitySelectionRequest(sport = "FUTSAL", levelGroup = "PETIZES")),
        )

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
    }

    @Test
    fun `Should create Cognito account after enrollment`() {
        // Given
        mockActiveSeason()
        val request = createValidRequest()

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
    fun `Should handle multiple selections in single enrollment`() {
        // Given
        mockActiveSeason()
        val request = createValidRequest(
            selections = listOf(
                ActivitySelectionRequest(sport = "FUTSAL", levelGroup = "PETIZES"),
                ActivitySelectionRequest(sport = "XADREZ", levelGroup = "INICIACAO"),
            ),
        )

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

    @Test
    fun `Should persist parent ccValidity on new enrollment`() {
        // Given
        mockActiveSeason()
        val parentWithCcValidity = validParentRequest.copy(
            cc = "12345678ZZ90",
            ccValidity = LocalDate.of(2030, 12, 31),
        )
        val request = createValidRequest().copy(parent = parentWithCcValidity)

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
        val parentCaptor = argumentCaptor<Parent>()
        verify(parentRepository).save(parentCaptor.capture())
        assertEquals(LocalDate.of(2030, 12, 31), parentCaptor.firstValue.ccValidity)
    }

    @Test
    fun `Should update existing parent ccValidity on enrollment`() {
        // Given
        mockActiveSeason()
        val parentWithCcValidity = validParentRequest.copy(
            cc = "12345678ZZ90",
            ccValidity = LocalDate.of(2031, 6, 15),
        )
        val request = createValidRequest().copy(parent = parentWithCcValidity)

        val existingParent = Parent(
            name = "Maria Old",
            email = "maria@example.com",
            phone = "910000000",
            relation = ParentRelation.MAE,
            whatsAppConsent = true,
        )
        existingParent.id = UUID.randomUUID()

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
        assertEquals(LocalDate.of(2031, 6, 15), parentCaptor.firstValue.ccValidity)
    }
}
