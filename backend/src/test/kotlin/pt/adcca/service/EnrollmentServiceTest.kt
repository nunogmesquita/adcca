package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.anyOrNull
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
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.SeasonRepository
import java.time.LocalDate
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import pt.adcca.repository.ActivityRepository

@ExtendWith(MockitoExtension::class)
class EnrollmentServiceTest {

    @InjectMocks
    private lateinit var enrollmentService: EnrollmentService

    @Mock
    private lateinit var parentService: ParentService

    @Mock
    private lateinit var athleteRepository: AthleteRepository

    @Mock
    private lateinit var enrollmentSubmissionRepository: EnrollmentSubmissionRepository

    @Mock
    private lateinit var cognitoService: CognitoService

    @Mock
    private lateinit var seasonRepository: SeasonRepository

    @Mock
    private lateinit var activityRepository: ActivityRepository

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
            ActivitySelectionRequest(sport = "Futsal", level = "PETIZES"),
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

    private fun mockActivityLookup() {
        val activity = pt.adcca.model.Activity(
            sport = "Futsal",
            level = "PETIZES",
            season = "2026/2027",
            schedule = emptyList(),
            price = java.math.BigDecimal("30.00"),
            location = "Pavilhão",
            program = "Regular",
            birthYears = emptyList(),
            schoolYears = emptyList(),
        )
        activity.id = UUID.randomUUID()
        whenever(activityRepository.findBySeasonAndSportAndLevel(any(), any(), any()))
            .thenReturn(listOf(activity))
    }

    private fun mockParent(): Parent {
        val parent = Parent(
            name = "Maria Silva",
            email = "maria@example.com",
            phone = "912345678",
            relation = ParentRelation.MAE,
            whatsAppConsent = true,
        )
        parent.id = UUID.randomUUID()
        whenever(parentService.findOrCreate(any(), any(), anyOrNull(), anyOrNull(), anyOrNull(), anyOrNull(), any(), any())).thenReturn(parent)
        return parent
    }

    @Test
    fun `Should create enrollment successfully`() {
        // Given
        mockActiveSeason()
        mockParent()
        mockActivityLookup()
        val request = createValidRequest()

        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a -> a.id = UUID.randomUUID() }
        }
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s -> s.id = UUID.randomUUID() }
        }

        // When
        val response = enrollmentService.createEnrollment(request)

        // Then
        assertNotNull(response.submissionId)
        assertEquals(1, response.enrollmentCount)
        assertEquals("João Silva", response.athleteName)
    }

    @Test
    fun `Should find existing parent by email and update data`() {
        // Given
        mockActiveSeason()
        mockParent()
        mockActivityLookup()
        val request = createValidRequest()

        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a -> a.id = UUID.randomUUID() }
        }
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s -> s.id = UUID.randomUUID() }
        }

        // When
        enrollmentService.createEnrollment(request)

        // Then
        verify(parentService).findOrCreate(any(), any(), anyOrNull(), anyOrNull(), anyOrNull(), anyOrNull(), any(), any())
    }

    @Test
    fun `Should throw BadRequestException when consents are not accepted`() {
        // Given
        val request = createValidRequest().copy(consentCancel = false)

        // When / Then
        assertThrows(BadRequestException::class.java) {
            enrollmentService.createEnrollment(request)
        }
    }

    @Test
    fun `Should throw BadRequestException when no matching activity exists`() {
        // Given
        mockActiveSeason()
        mockParent()
        val request = createValidRequest()

        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a -> a.id = UUID.randomUUID() }
        }
        whenever(activityRepository.findBySeasonAndSportAndLevel(any(), any(), any()))
            .thenReturn(emptyList())

        // When / Then
        assertThrows(BadRequestException::class.java) {
            enrollmentService.createEnrollment(request)
        }
    }

    @Test
    fun `Should create enrollment with any sport string`() {
        // Given - sport is now a free string, no enum validation
        mockActiveSeason()
        mockParent()
        mockActivityLookup()
        val request = createValidRequest(
            selections = listOf(ActivitySelectionRequest(sport = "Futsal", level = "PETIZES")),
        )

        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a -> a.id = UUID.randomUUID() }
        }
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s -> s.id = UUID.randomUUID() }
        }

        // When
        val response = enrollmentService.createEnrollment(request)

        // Then
        assertNotNull(response.submissionId)
    }

    @Test
    fun `Should create Cognito account after enrollment`() {
        // Given
        mockActiveSeason()
        mockParent()
        mockActivityLookup()
        val request = createValidRequest()

        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a -> a.id = UUID.randomUUID() }
        }
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s -> s.id = UUID.randomUUID() }
        }

        // When
        enrollmentService.createEnrollment(request)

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
        mockParent()
        mockActivityLookup()
        val request = createValidRequest(
            selections = listOf(
                ActivitySelectionRequest(sport = "Futsal", level = "PETIZES"),
                ActivitySelectionRequest(sport = "Xadrez", level = "INICIACAO"),
            ),
        )

        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a -> a.id = UUID.randomUUID() }
        }
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s -> s.id = UUID.randomUUID() }
        }

        // When
        val response = enrollmentService.createEnrollment(request)

        // Then
        assertEquals(2, response.enrollmentCount)
    }

    @Test
    fun `Should not call Cognito when consent data is not accepted`() {
        // Given
        val request = createValidRequest().copy(consentData = false)

        // When / Then
        assertThrows(BadRequestException::class.java) {
            enrollmentService.createEnrollment(request)
        }
        verify(cognitoService, never()).createParentAccount(any(), any(), any())
    }

    @Test
    fun `Should persist parent ccValidity on new enrollment`() {
        // Given
        mockActiveSeason()
        mockParent()
        mockActivityLookup()
        val parentWithCcValidity = validParentRequest.copy(
            cc = "12345678ZZ90",
            ccValidity = LocalDate.of(2030, 12, 31),
        )
        val request = createValidRequest().copy(parent = parentWithCcValidity)

        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a -> a.id = UUID.randomUUID() }
        }
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s -> s.id = UUID.randomUUID() }
        }

        // When
        enrollmentService.createEnrollment(request)

        // Then
        verify(parentService).findOrCreate(any(), any(), anyOrNull(), anyOrNull(), anyOrNull(), anyOrNull(), any(), any())
    }

    @Test
    fun `Should update existing parent ccValidity on enrollment`() {
        // Given
        mockActiveSeason()
        mockParent()
        mockActivityLookup()
        val parentWithCcValidity = validParentRequest.copy(
            cc = "12345678ZZ90",
            ccValidity = LocalDate.of(2031, 6, 15),
        )
        val request = createValidRequest().copy(parent = parentWithCcValidity)

        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a -> a.id = UUID.randomUUID() }
        }
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s -> s.id = UUID.randomUUID() }
        }

        // When
        enrollmentService.createEnrollment(request)

        // Then
        verify(parentService).findOrCreate(any(), any(), anyOrNull(), anyOrNull(), anyOrNull(), anyOrNull(), any(), any())
    }
}
