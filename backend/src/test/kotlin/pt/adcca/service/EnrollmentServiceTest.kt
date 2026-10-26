package pt.adcca.service

import java.time.LocalDate
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.Mockito.lenient
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.anyOrNull
import org.mockito.kotlin.eq
import org.mockito.kotlin.isNull
import org.mockito.kotlin.never
import org.mockito.kotlin.times
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.controller.dto.ActivitySelectionRequest
import pt.adcca.controller.dto.AddActivityRequest
import pt.adcca.controller.dto.AthleteRequest
import pt.adcca.controller.dto.CreateEnrollmentRequest
import pt.adcca.controller.dto.ParentRequest
import pt.adcca.controller.dto.RenewEnrollmentRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.Athlete
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.SeasonRepository

@ExtendWith(MockitoExtension::class)
class EnrollmentServiceTest {

    @Mock
    private lateinit var uploadGrantService: UploadGrantService

    @Mock
    private lateinit var measurementService: AthleteMeasurementService

    @InjectMocks
    private lateinit var enrollmentService: EnrollmentService

    @Mock
    private lateinit var parentService: ParentService

    @Mock
    private lateinit var athleteRepository: AthleteRepository

    @Mock
    private lateinit var enrollmentSubmissionRepository: EnrollmentSubmissionRepository

    @Mock
    private lateinit var enrollmentRepository: pt.adcca.repository.EnrollmentRepository


    @Mock
    private lateinit var seasonRepository: SeasonRepository

    @Mock
    private lateinit var activityRepository: ActivityRepository

    @Mock
    private lateinit var teamService: TeamService

    @Mock
    private lateinit var emailService: EmailService

    @Mock
    private lateinit var documentService: DocumentService

    @Mock
    private lateinit var enrollmentStatusResolver: EnrollmentStatusResolver

    @Mock
    private lateinit var enrollmentCancellationService: EnrollmentCancellationService

    @Mock
    private lateinit var athleteArchivingService: AthleteArchivingService

    @Mock
    private lateinit var eventPublisher: org.springframework.context.ApplicationEventPublisher

    @Mock
    private lateinit var duplicateCheck: pt.adcca.service.identity.DuplicateCheck

    @Mock
    private lateinit var coachChildClaimService: CoachChildClaimService

    @BeforeEach
    fun defaultStatusResolution() {
        // By default an enrollment fits (ACTIVE). Capacity-specific tests override this.
        lenient().whenever(enrollmentStatusResolver.resolve(any()))
            .thenReturn(pt.adcca.model.EnrollmentStatus.ACTIVE)
    }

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
            birthYears = (2005..2020).toList(),
            schoolYears = emptyList(),
        )
        activity.id = UUID.randomUUID()
        whenever(activityRepository.findBySeasonAndSportAndLevel(any(), any(), any()))
            .thenReturn(listOf(activity))
    }

    private fun mockParent(publicSubmission: Boolean = true): Parent {
        val parent = Parent(
            name = "Maria Silva",
            email = "maria@example.com",
            phone = "912345678",
            relation = ParentRelation.MAE,
            whatsAppConsent = true,
        )
        parent.id = UUID.randomUUID()
        if (publicSubmission) {
            whenever(parentService.findOrCreateForVerifiedSubmission(any(), any(), anyOrNull(), anyOrNull(), anyOrNull(), anyOrNull(), any(), any())).thenReturn(parent)
        } else {
            whenever(parentService.findOrCreate(any(), any(), anyOrNull(), anyOrNull(), anyOrNull(), anyOrNull(), any(), any())).thenReturn(parent)
        }
        return parent
    }

    private fun mockNoSiblings() {
        whenever(athleteRepository.findByParentId(any())).thenReturn(emptyList())
    }

    @Test
    fun `Should create enrollment successfully`() {
        // Given
        mockActiveSeason()
        mockParent()
        mockNoSiblings()
        mockActivityLookup()
        val request = createValidRequest()

        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a -> a.id = UUID.randomUUID() }
        }
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s ->
                s.id = UUID.randomUUID()
                s.enrollments.forEach { e -> if (e.id == null) e.id = UUID.randomUUID() }
            }
        }

        // When
        val response = enrollmentService.createEnrollment(request, VERIFIED_EMAIL)

        // Then
        assertNotNull(response.submissionId)
        assertEquals(1, response.enrollmentCount)
        assertEquals("João Silva", response.athleteName)
    }

    @Test
    fun `Should refuse a parent enrolling an athlete in an activity that is not open to them`() {
        mockActiveSeason()
        mockParent()
                whenever(activityRepository.findBySeasonAndSportAndLevel(any(), any(), any())).thenReturn(
            listOf(
                pt.adcca.model.Activity(
                    sport = "Futsal", level = "PETIZES", season = "2026/2027",
                    price = java.math.BigDecimal("30.00"), location = "Pavilhão",
                    birthYears = listOf(2008), schoolYears = emptyList(),
                ).also { it.id = UUID.randomUUID() },
            ),
        )
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a -> a.id = UUID.randomUUID() }
        }

        val ex = org.junit.jupiter.api.Assertions.assertThrows(pt.adcca.error.BadRequestException::class.java) {
            enrollmentService.createEnrollment(createValidRequest(), VERIFIED_EMAIL)
        }

        assertEquals("Atleta não elegível para Futsal PETIZES", ex.message)
    }

    @Test
    fun `Should find existing parent by email and update data`() {
        // Given
        mockActiveSeason()
        mockParent()
        mockNoSiblings()
        mockActivityLookup()
        val request = createValidRequest()

        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a -> a.id = UUID.randomUUID() }
        }
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s ->
                s.id = UUID.randomUUID()
                s.enrollments.forEach { e -> if (e.id == null) e.id = UUID.randomUUID() }
            }
        }

        // When
        enrollmentService.createEnrollment(request, VERIFIED_EMAIL)

        // Then
        verify(parentService).findOrCreateForVerifiedSubmission(any(), any(), anyOrNull(), anyOrNull(), anyOrNull(), anyOrNull(), any(), any())
    }

    @Test
    fun `Should throw BadRequestException when consents are not accepted`() {
        // Given
        val request = createValidRequest().copy(consentCancel = false)

        // When / Then
        assertThrows(BadRequestException::class.java) {
            enrollmentService.createEnrollment(request, VERIFIED_EMAIL)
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
            enrollmentService.createEnrollment(request, VERIFIED_EMAIL)
        }
    }

    @Test
    fun `Should create enrollment with any sport string`() {
        // Given - sport is now a free string, no enum validation
        mockActiveSeason()
        mockParent()
        mockNoSiblings()
        mockActivityLookup()
        val request = createValidRequest(
            selections = listOf(ActivitySelectionRequest(sport = "Futsal", level = "PETIZES")),
        )

        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a -> a.id = UUID.randomUUID() }
        }
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s ->
                s.id = UUID.randomUUID()
                s.enrollments.forEach { e -> if (e.id == null) e.id = UUID.randomUUID() }
            }
        }

        // When
        val response = enrollmentService.createEnrollment(request, VERIFIED_EMAIL)

        // Then
        assertNotNull(response.submissionId)
    }

    @Test
    fun `a public enrollment cannot claim the sibling or coach-child discount`() {
        mockActiveSeason()
        val parent = mockParent()
        mockNoSiblings()
        mockActivityLookup()
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a -> a.id = UUID.randomUUID() }
        }
        val saved = argumentCaptor<EnrollmentSubmission>()
        whenever(enrollmentSubmissionRepository.save(saved.capture())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s ->
                s.id = UUID.randomUUID()
                s.enrollments.forEach { e -> if (e.id == null) e.id = UUID.randomUUID() }
            }
        }

        enrollmentService.createEnrollment(createValidRequest().copy(hasSibling = true, isCoachChild = true), VERIFIED_EMAIL)

        assertEquals(false, parent.coachChildDiscount)
        // The declarations are kept for an admin to verify, and queued for review.
        assertTrue(saved.firstValue.observations!!.contains(Messages.CLAIMED_SIBLING_DISCOUNT))
        assertTrue(saved.firstValue.observations!!.contains(Messages.CLAIMED_COACH_CHILD_DISCOUNT))
        verify(coachChildClaimService).record(parent)
    }

    @Test
    fun `a public enrollment without a coach-child claim queues nothing`() {
        mockActiveSeason()
        mockParent()
        mockNoSiblings()
        mockActivityLookup()
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a -> a.id = UUID.randomUUID() }
        }
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s ->
                s.id = UUID.randomUUID()
                s.enrollments.forEach { e -> if (e.id == null) e.id = UUID.randomUUID() }
            }
        }

        enrollmentService.createEnrollment(createValidRequest().copy(isCoachChild = false), VERIFIED_EMAIL)

        verify(coachChildClaimService, never()).record(any())
    }

    @Test
    fun `Should handle multiple selections in single enrollment`() {
        // Given
        mockActiveSeason()
        mockParent()
        mockNoSiblings()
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
            (it.arguments[0] as EnrollmentSubmission).also { s ->
                s.id = UUID.randomUUID()
                s.enrollments.forEach { e -> if (e.id == null) e.id = UUID.randomUUID() }
            }
        }

        // When
        val response = enrollmentService.createEnrollment(request, VERIFIED_EMAIL)

        // Then
        assertEquals(2, response.enrollmentCount)
    }

    @Test
    fun `Should reject an enrollment when consent data is not accepted`() {
        // Given
        val request = createValidRequest().copy(consentData = false)

        // When / Then
        assertThrows(BadRequestException::class.java) {
            enrollmentService.createEnrollment(request, VERIFIED_EMAIL)
        }
    }

    @Test
    fun `Should persist parent ccValidity on new enrollment`() {
        // Given
        mockActiveSeason()
        mockParent()
        mockNoSiblings()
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
            (it.arguments[0] as EnrollmentSubmission).also { s ->
                s.id = UUID.randomUUID()
                s.enrollments.forEach { e -> if (e.id == null) e.id = UUID.randomUUID() }
            }
        }

        // When
        enrollmentService.createEnrollment(request, VERIFIED_EMAIL)

        // Then
        verify(parentService).findOrCreateForVerifiedSubmission(any(), any(), anyOrNull(), anyOrNull(), anyOrNull(), anyOrNull(), any(), any())
    }

    @Test
    fun `Should update existing parent ccValidity on enrollment`() {
        // Given
        mockActiveSeason()
        mockParent()
        mockNoSiblings()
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
            (it.arguments[0] as EnrollmentSubmission).also { s ->
                s.id = UUID.randomUUID()
                s.enrollments.forEach { e -> if (e.id == null) e.id = UUID.randomUUID() }
            }
        }

        // When
        enrollmentService.createEnrollment(request, VERIFIED_EMAIL)

        // Then
        verify(parentService).findOrCreateForVerifiedSubmission(any(), any(), anyOrNull(), anyOrNull(), anyOrNull(), anyOrNull(), any(), any())
    }

    // --- Team auto-assignment tests ---

    @Test
    fun `Should assign athlete to default team for each activity on enrollment`() {
        // Given
        mockActiveSeason()
        val parent = mockParent()
        mockNoSiblings()
        mockActivityLookup()
        val request = createValidRequest()
        val athleteId = UUID.randomUUID()

        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a -> a.id = athleteId }
        }
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s ->
                s.id = UUID.randomUUID()
                s.enrollments.forEach { e -> if (e.id == null) e.id = UUID.randomUUID() }
            }
        }

        // When
        enrollmentService.createEnrollment(request, VERIFIED_EMAIL)

        // Then
        verify(teamService).assignAthleteToDefaultTeam(any(), eq(athleteId))
    }

    @Test
    fun `Should assign athlete to default team for each activity when multiple selections`() {
        // Given
        mockActiveSeason()
        val parent = mockParent()
        mockNoSiblings()
        val request = createValidRequest(
            selections = listOf(
                ActivitySelectionRequest(sport = "Futsal", level = "PETIZES"),
                ActivitySelectionRequest(sport = "Xadrez", level = "INICIACAO"),
            ),
        )

        val activityFutsal = pt.adcca.model.Activity(
            sport = "Futsal",
            level = "PETIZES",
            season = "2026/2027",
            schedule = emptyList(),
            price = java.math.BigDecimal("30.00"),
            location = "Pavilhão",
            program = "Regular",
            birthYears = (2005..2020).toList(),
            schoolYears = emptyList(),
        )
        activityFutsal.id = UUID.randomUUID()

        val activityXadrez = pt.adcca.model.Activity(
            sport = "Xadrez",
            level = "INICIACAO",
            season = "2026/2027",
            schedule = emptyList(),
            price = java.math.BigDecimal("20.00"),
            location = "Sala 1",
            program = "Regular",
            birthYears = (2005..2020).toList(),
            schoolYears = emptyList(),
        )
        activityXadrez.id = UUID.randomUUID()

        whenever(activityRepository.findBySeasonAndSportAndLevel("2026/2027", "Futsal", "PETIZES"))
            .thenReturn(listOf(activityFutsal))
        whenever(activityRepository.findBySeasonAndSportAndLevel("2026/2027", "Xadrez", "INICIACAO"))
            .thenReturn(listOf(activityXadrez))

        val athleteId = UUID.randomUUID()
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a -> a.id = athleteId }
        }
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s ->
                s.id = UUID.randomUUID()
                s.enrollments.forEach { e -> if (e.id == null) e.id = UUID.randomUUID() }
            }
        }

        // When
        enrollmentService.createEnrollment(request, VERIFIED_EMAIL)

        // Then - called once per activity
        verify(teamService, times(2)).assignAthleteToDefaultTeam(any(), eq(athleteId))
    }

    // --- Sibling auto-detection tests ---

    @Test
    fun `Should auto-link siblings when same parent has existing athletes`() {
        // Given
        mockActiveSeason()
        mockActivityLookup()

        val parent = Parent(
            name = "Maria Silva",
            email = "maria@example.com",
            phone = "912345678",
            relation = ParentRelation.MAE,
            whatsAppConsent = true,
        )
        parent.id = UUID.randomUUID()
        whenever(parentService.findOrCreateForVerifiedSubmission(any(), any(), anyOrNull(), anyOrNull(), anyOrNull(), anyOrNull(), any(), any())).thenReturn(parent)

        val existingSibling = Athlete(
            name = "Pedro Silva",
            birthDate = LocalDate.of(2013, 5, 1),
            gender = Gender.M,
            schoolYear = "ANO_8",
            isCaldinhasStudent = true,
            parent = parent,
        )
        existingSibling.id = UUID.randomUUID()

        // findByParentId returns existing sibling
        whenever(athleteRepository.findByParentId(parent.id!!)).thenAnswer {
            listOf(existingSibling)
        }

        val athleteId = UUID.randomUUID()
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a ->
                if (a.id == null) a.id = athleteId
            }
        }
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s ->
                s.id = UUID.randomUUID()
                s.enrollments.forEach { e -> if (e.id == null) e.id = UUID.randomUUID() }
            }
        }

        val request = createValidRequest()

        // When
        enrollmentService.createEnrollment(request, VERIFIED_EMAIL)

        // Then - submission saved once; sibling status is derived, not stored
        verify(enrollmentSubmissionRepository, times(1)).save(any<EnrollmentSubmission>())
        // Sibling link created - athlete saved: 1 initial + 1 save sibling + 1 save new athlete
        verify(athleteRepository, times(3)).save(any<Athlete>())
    }

    @Test
    fun `Should link both athletes when an existing sibling is found`() {
        // Given
        mockActiveSeason()
        mockActivityLookup()

        val parent = Parent(
            name = "Maria Silva",
            email = "maria@example.com",
            phone = "912345678",
            relation = ParentRelation.MAE,
            whatsAppConsent = true,
        )
        parent.id = UUID.randomUUID()
        whenever(parentService.findOrCreateForVerifiedSubmission(any(), any(), anyOrNull(), anyOrNull(), anyOrNull(), anyOrNull(), any(), any())).thenReturn(parent)

        val existingSibling = Athlete(
            name = "Ana Silva",
            birthDate = LocalDate.of(2014, 7, 20),
            gender = Gender.F,
            schoolYear = "ANO_7",
            isCaldinhasStudent = false,
            parent = parent,
        )
        existingSibling.id = UUID.randomUUID()

        whenever(athleteRepository.findByParentId(parent.id!!)).thenAnswer {
            listOf(existingSibling)
        }

        val athleteId = UUID.randomUUID()
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a ->
                if (a.id == null) a.id = athleteId
            }
        }

        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s ->
                if (s.id == null) s.id = UUID.randomUUID()
                s.enrollments.forEach { e -> if (e.id == null) e.id = UUID.randomUUID() }
            }
        }

        val request = createValidRequest()

        // When
        enrollmentService.createEnrollment(request, VERIFIED_EMAIL)

        // Then - the new athlete and the existing sibling are linked both ways
        assertEquals(1, existingSibling.siblings.size)
    }

    @Test
    fun `Should not link siblings when parent has no other athletes`() {
        // Given
        mockActiveSeason()
        val parent = mockParent()
        mockNoSiblings()
        mockActivityLookup()
        val request = createValidRequest()
        val athleteId = UUID.randomUUID()

        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a -> a.id = athleteId }
        }
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s ->
                s.id = UUID.randomUUID()
                s.enrollments.forEach { e -> if (e.id == null) e.id = UUID.randomUUID() }
            }
        }

        // When
        enrollmentService.createEnrollment(request, VERIFIED_EMAIL)

        // Then - submission saved only once
        verify(enrollmentSubmissionRepository, times(1)).save(any<EnrollmentSubmission>())
        // athlete saved only once (initial creation, no sibling linking)
        verify(athleteRepository, times(1)).save(any<Athlete>())
    }

    // --- Renewal Tests ---

    private fun createRenewRequest(athleteId: UUID) = RenewEnrollmentRequest(
        athleteId = athleteId,
        athlete = validAthleteRequest.copy(schoolYear = "ANO_7"),
        parent = validParentRequest,
        selections = listOf(ActivitySelectionRequest(sport = "Futsal", level = "PETIZES")),
        isCoachChild = false,
        consentCancel = true,
        consentData = true,
        consentImage = true,
    )

    private fun createExistingAthlete(parent: Parent): Athlete {
        val athlete = Athlete(
            name = "João Silva",
            birthDate = LocalDate.of(2015, 3, 10),
            gender = Gender.M,
            schoolYear = "ANO_6",
            isCaldinhasStudent = true,
            parent = parent,
        )
        athlete.id = UUID.randomUUID()
        return athlete
    }

    @Test
    fun `renewEnrollment keeps the athlete under the verified parent, whatever email the form carries`() {
        val parent = mockParent(publicSubmission = false)
        val athlete = createExistingAthlete(parent)
        mockActiveSeason()
        mockActivityLookup()
        mockNoSiblings()
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findActiveByAthleteIdAndSeason(eq(athlete.id!!), any()))
            .thenReturn(emptyList())
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer { it.arguments[0] as Athlete }
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s ->
                s.id = UUID.randomUUID()
                s.enrollments.forEach { e -> if (e.id == null) e.id = UUID.randomUUID() }
            }
        }
        val request = createRenewRequest(athlete.id!!)
        request.parent = request.parent.copy(email = "another.family@example.com")

        enrollmentService.renewEnrollment(request, VERIFIED_EMAIL)

        verify(parentService).findOrCreate(
            eq(VERIFIED_EMAIL), any(), anyOrNull(), anyOrNull(), anyOrNull(), anyOrNull(), any(), any(),
        )
    }

    @Test
    fun `renewEnrollment should update athlete and create enrollments`() {
        // Given
        val parent = mockParent(publicSubmission = false)
        val athlete = createExistingAthlete(parent)
        mockActiveSeason()
        mockActivityLookup()
        mockNoSiblings()

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findActiveByAthleteIdAndSeason(eq(athlete.id!!), any()))
            .thenReturn(emptyList())
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer { it.arguments[0] as Athlete }
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s ->
                s.id = UUID.randomUUID()
                s.enrollments.forEach { e -> if (e.id == null) e.id = UUID.randomUUID() }
            }
        }

        val request = createRenewRequest(athlete.id!!)

        // When
        val response = enrollmentService.renewEnrollment(request, VERIFIED_EMAIL)

        // Then
        assertNotNull(response.submissionId)
        assertEquals(athlete.id.toString(), response.athleteId)
        assertEquals(parent.id.toString(), response.parentId)
        assertEquals(1, response.enrollmentCount)
        assertEquals("ANO_7", athlete.schoolYear)
        verify(athleteRepository).save(athlete)
        verify(athleteArchivingService).syncArchiveState(
            eq(athlete.id!!), any(), eq(pt.adcca.model.ArchivedReason.NO_LIVE_ENROLLMENTS), any(),
        )
    }

    @Test
    fun `renewEnrollment should throw when athlete already enrolled in active season`() {
        // Given
        val parent = Parent(
            name = "Maria Silva",
            email = "maria@example.com",
            phone = "912345678",
            relation = ParentRelation.MAE,
            whatsAppConsent = true,
        )
        parent.id = UUID.randomUUID()
        val athlete = createExistingAthlete(parent)
        mockActiveSeason()

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))

        val existingEnrollment = pt.adcca.model.Enrollment(
            submission = EnrollmentSubmission(
                athlete = athlete,
                parent = parent,
                season = "2026/2027",
                consentCancel = true,
                consentData = true,
            ),
            athlete = athlete,
            activity = pt.adcca.model.Activity(
                sport = "Futsal",
                level = "PETIZES",
                season = "2026/2027",
                schedule = emptyList(),
                price = java.math.BigDecimal("30.00"),
                location = "Pavilhão",
                program = "Regular",
                birthYears = (2005..2020).toList(),
                schoolYears = emptyList(),
            ),
        )
        whenever(enrollmentRepository.findActiveByAthleteIdAndSeason(eq(athlete.id!!), any()))
            .thenReturn(listOf(existingEnrollment))

        val request = createRenewRequest(athlete.id!!)

        // When/Then
        assertThrows(BadRequestException::class.java) {
            enrollmentService.renewEnrollment(request, VERIFIED_EMAIL)
        }
    }

    @Test
    fun `renewEnrollment should throw when athlete not found`() {
        // Given
        val fakeId = UUID.randomUUID()
        whenever(athleteRepository.findById(fakeId)).thenReturn(Optional.empty())
        val request = createRenewRequest(fakeId)

        // When/Then
        assertThrows(pt.adcca.error.NotFoundException::class.java) {
            enrollmentService.renewEnrollment(request, VERIFIED_EMAIL)
        }
    }

    @Test
    fun `renewEnrollment should throw when consents not given`() {
        val request = createRenewRequest(UUID.randomUUID()).apply {
            consentCancel = false
        }

        assertThrows(BadRequestException::class.java) {
            enrollmentService.renewEnrollment(request, VERIFIED_EMAIL)
        }
    }

    // --- Search with filter tests ---

    // --- Capacity / waiting-list tests ---

    private fun mockCappedActivity(maxAthletes: Int?, waitlistEnabled: Boolean): pt.adcca.model.Activity {
        val activity = pt.adcca.model.Activity(
            sport = "Futsal",
            level = "PETIZES",
            season = "2026/2027",
            schedule = emptyList(),
            price = java.math.BigDecimal("30.00"),
            location = "Pavilhão",
            program = "Regular",
            birthYears = (2005..2020).toList(),
            schoolYears = emptyList(),
            maxAthletes = maxAthletes,
            waitlistEnabled = waitlistEnabled,
        )
        activity.id = UUID.randomUUID()
        whenever(activityRepository.findBySeasonAndSportAndLevel(any(), any(), any()))
            .thenReturn(listOf(activity))
        return activity
    }

    private fun mockSaves(athleteId: UUID = UUID.randomUUID()) {
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a -> if (a.id == null) a.id = athleteId }
        }
        var savedSubmission: EnrollmentSubmission? = null
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s ->
                if (s.id == null) s.id = UUID.randomUUID()
                s.enrollments.forEach { e -> if (e.id == null) e.id = UUID.randomUUID() }
                savedSubmission = s
            }
        }
        lastSavedSubmission = { savedSubmission }
    }

    private var lastSavedSubmission: () -> EnrollmentSubmission? = { null }

    @Test
    fun `enrollment is ACTIVE when under capacity`() {
        mockActiveSeason()
        mockParent()
        mockNoSiblings()
        mockCappedActivity(maxAthletes = 10, waitlistEnabled = true)
        mockSaves()

        enrollmentService.createEnrollment(createValidRequest(), VERIFIED_EMAIL)

        val submission = lastSavedSubmission()!!
        assertEquals(pt.adcca.model.EnrollmentStatus.ACTIVE, submission.enrollments.first().status)
        verify(teamService).assignAthleteToDefaultTeam(any(), any())
    }

    @Test
    fun `enrollment is WAITLISTED when full and waitlist enabled, with no team assignment`() {
        mockActiveSeason()
        mockParent()
        mockNoSiblings()
        mockCappedActivity(maxAthletes = 10, waitlistEnabled = true)
        whenever(enrollmentStatusResolver.resolve(any()))
            .thenReturn(pt.adcca.model.EnrollmentStatus.WAITLISTED)
        mockSaves()

        val response = enrollmentService.createEnrollment(createValidRequest(), VERIFIED_EMAIL)

        val submission = lastSavedSubmission()!!
        assertEquals(pt.adcca.model.EnrollmentStatus.WAITLISTED, submission.enrollments.first().status)
        // Waitlisted enrollments do not get a team or a confirmation email, but a waiting-list notice
        verify(teamService, never()).assignAthleteToDefaultTeam(any(), any())
        verify(emailService, never()).sendEnrollmentConfirmation(any(), any(), any(), any())
        verify(emailService).sendWaitlistReceived(any(), any(), eq(listOf("Futsal - PETIZES (lista de espera)")), any())
        assertEquals("WAITLISTED", response.enrollments.single().status)
    }

    @Test
    fun `a mix of confirmed and waitlisted activities gets one email listing both`() {
        mockActiveSeason()
        mockParent()
        mockNoSiblings()
        mockCappedActivity(maxAthletes = 10, waitlistEnabled = true)
        whenever(enrollmentStatusResolver.resolve(any()))
            .thenReturn(pt.adcca.model.EnrollmentStatus.ACTIVE, pt.adcca.model.EnrollmentStatus.WAITLISTED)
        mockSaves()

        val response = enrollmentService.createEnrollment(
            createValidRequest(
                selections = listOf(
                    ActivitySelectionRequest(sport = "Futsal", level = "PETIZES"),
                    ActivitySelectionRequest(sport = "Futsal", level = "PETIZES"),
                ),
            ),
            VERIFIED_EMAIL,
        )

        verify(emailService).sendEnrollmentWithWaitlist(
            any(), any(),
            eq(listOf("Futsal - PETIZES")),
            eq(listOf("Futsal - PETIZES (lista de espera)")),
            any(),
        )
        assertEquals(listOf("ACTIVE", "WAITLISTED"), response.enrollments.map { it.status })
    }

    @Test
    fun `enrollment is blocked when full and waitlist disabled`() {
        mockActiveSeason()
        mockParent()
        mockCappedActivity(maxAthletes = 10, waitlistEnabled = false)
        whenever(enrollmentStatusResolver.resolve(any()))
            .thenThrow(BadRequestException(pt.adcca.error.Messages.ACTIVITY_FULL.format("Futsal", "PETIZES")))
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).also { a -> if (a.id == null) a.id = UUID.randomUUID() }
        }

        assertThrows(BadRequestException::class.java) {
            enrollmentService.createEnrollment(createValidRequest(), VERIFIED_EMAIL)
        }
    }

    // --- addActivities: removals + empty guard ---

    @Test
    fun `addActivities throws when neither adds nor removals provided`() {
        val request = AddActivityRequest(athleteId = UUID.randomUUID(), selections = emptyList(), removals = emptyList())

        assertThrows(BadRequestException::class.java) {
            enrollmentService.addActivities(request)
        }
        verify(enrollmentCancellationService, never()).cancel(any())
    }

    @Test
    fun `addActivities remove-only cancels the matching live enrollment`() {
        val parent = plainParent()
        val athlete = createExistingAthlete(parent)
        mockActiveSeason()
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))

        val live = liveEnrollment(athlete, "Futsal", "PETIZES", pt.adcca.model.EnrollmentStatus.ACTIVE)
        whenever(enrollmentRepository.findActiveOrWaitlistedByAthleteIdAndSeason(eq(athlete.id!!), any()))
            .thenReturn(listOf(live))

        val request = AddActivityRequest(
            athleteId = athlete.id!!,
            selections = emptyList(),
            removals = listOf(ActivitySelectionRequest("Futsal", "PETIZES")),
        )

        val response = enrollmentService.addActivities(request)

        verify(enrollmentCancellationService).cancel(live)
        verify(athleteArchivingService).syncArchiveState(
            eq(athlete.id!!), any(), eq(pt.adcca.model.ArchivedReason.PARENT_REMOVED_ACTIVITIES), any(),
        )
        verify(emailService).sendEnrollmentChanges(
            eq(parent),
            eq(athlete.name),
            eq(emptyList()),
            eq(listOf("Futsal - PETIZES")),
            any(),
            eq(emptyList()),
        )
        assertEquals(athlete.id.toString(), response.athleteId)
    }

    @Test
    fun `addActivities silently skips a removal with no matching live enrollment`() {
        val parent = plainParent()
        val athlete = createExistingAthlete(parent)
        mockActiveSeason()
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findActiveOrWaitlistedByAthleteIdAndSeason(eq(athlete.id!!), any()))
            .thenReturn(emptyList())

        val request = AddActivityRequest(
            athleteId = athlete.id!!,
            selections = emptyList(),
            removals = listOf(ActivitySelectionRequest("Voleibol", "INFANTIS")),
        )

        enrollmentService.addActivities(request)

        verify(enrollmentCancellationService, never()).cancel(any())
    }

    @Test
    fun `addActivities mixed add and remove cancels removal and creates addition`() {
        val parent = plainParent()
        val athlete = createExistingAthlete(parent)
        mockActiveSeason()
        mockActivityLookup()
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))

        val live = liveEnrollment(athlete, "Voleibol", "INFANTIS", pt.adcca.model.EnrollmentStatus.WAITLISTED)
        whenever(enrollmentRepository.findActiveOrWaitlistedByAthleteIdAndSeason(eq(athlete.id!!), any()))
            .thenReturn(listOf(live))
        whenever(enrollmentRepository.findActiveByAthleteIdAndSeason(eq(athlete.id!!), any()))
            .thenReturn(emptyList())
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).also { s ->
                s.id = UUID.randomUUID()
                s.enrollments.forEach { e -> if (e.id == null) e.id = UUID.randomUUID() }
            }
        }

        val request = AddActivityRequest(
            athleteId = athlete.id!!,
            selections = listOf(ActivitySelectionRequest("Futsal", "PETIZES")),
            removals = listOf(ActivitySelectionRequest("Voleibol", "INFANTIS")),
        )

        val response = enrollmentService.addActivities(request)

        verify(enrollmentCancellationService).cancel(live)
        verify(athleteArchivingService).syncArchiveState(
            eq(athlete.id!!), any(), eq(pt.adcca.model.ArchivedReason.PARENT_REMOVED_ACTIVITIES), any(),
        )
        verify(emailService).sendEnrollmentChanges(
            eq(parent),
            eq(athlete.name),
            eq(listOf("Futsal - PETIZES")),
            eq(listOf("Voleibol - INFANTIS")),
            any(),
            eq(emptyList()),
        )
        // No add-only confirmation email in the add/remove flow — the changes summary replaces it.
        verify(emailService, never()).sendEnrollmentConfirmation(any(), any(), any(), any())
        assertNotNull(response.submissionId)
        assertEquals(1, response.enrollmentCount)
    }

    // --- getAthleteActiveSports: status + waitlist rank ---

    @Test
    fun `getAthleteActiveSports returns status and null rank for active, FIFO rank for waitlisted`() {
        val parent = plainParent()
        val athlete = createExistingAthlete(parent)
        mockActiveSeason()
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))

        val active = liveEnrollment(athlete, "Futsal", "PETIZES", pt.adcca.model.EnrollmentStatus.ACTIVE)
        val waitlisted = liveEnrollment(athlete, "Voleibol", "INFANTIS", pt.adcca.model.EnrollmentStatus.WAITLISTED)
        whenever(enrollmentRepository.findActiveOrWaitlistedByAthleteIdAndSeason(eq(athlete.id!!), any()))
            .thenReturn(listOf(active, waitlisted))

        // Waitlist for the Voleibol activity: two ahead, target is 3rd.
        val ahead1 = liveEnrollment(athlete, "Voleibol", "INFANTIS", pt.adcca.model.EnrollmentStatus.WAITLISTED)
        val ahead2 = liveEnrollment(athlete, "Voleibol", "INFANTIS", pt.adcca.model.EnrollmentStatus.WAITLISTED)
        whenever(
            enrollmentRepository.findByActivityIdAndStatusOrderByCreatedAtAsc(
                eq(waitlisted.activity.id!!),
                eq(pt.adcca.model.EnrollmentStatus.WAITLISTED),
            ),
        ).thenReturn(listOf(ahead1, ahead2, waitlisted))

        val result = enrollmentService.getAthleteActiveSports(athlete.id!!)

        val activeDto = result.first { it.sport == "Futsal" }
        val waitDto = result.first { it.sport == "Voleibol" }
        assertEquals("ACTIVE", activeDto.status)
        assertEquals(null, activeDto.waitlistRank)
        assertEquals("WAITLISTED", waitDto.status)
        assertEquals(3, waitDto.waitlistRank)
    }

    private fun plainParent(): Parent = Parent(
        name = "Maria Silva",
        email = "maria@example.com",
        phone = "912345678",
        relation = ParentRelation.MAE,
        whatsAppConsent = true,
    ).apply { id = UUID.randomUUID() }

    private fun liveEnrollment(
        athlete: Athlete,
        sport: String,
        level: String,
        status: pt.adcca.model.EnrollmentStatus,
    ): pt.adcca.model.Enrollment {
        val activity = pt.adcca.model.Activity(
            sport = sport,
            level = level,
            season = "2026/2027",
            schedule = emptyList(),
            price = java.math.BigDecimal("30.00"),
            location = "Pavilhão",
            program = "Regular",
            birthYears = (2005..2020).toList(),
            schoolYears = emptyList(),
        ).apply { id = UUID.randomUUID() }
        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = athlete.parent,
            season = "2026/2027",
            consentCancel = true,
            consentData = true,
        )
        return pt.adcca.model.Enrollment(
            submission = submission,
            athlete = athlete,
            activity = activity,
            status = status,
        ).apply { id = UUID.randomUUID() }
    }

    private companion object {
        const val VERIFIED_EMAIL = "maria@example.com"
    }

    @Test
    fun `parentCancel cancels the enrollment and tells the parent which activity was removed`() {
        val parent = Parent(name = "Maria Silva", email = "maria@example.com", relation = ParentRelation.MAE)
        val athlete = Athlete(
            name = "João Silva",
            birthDate = LocalDate.of(2015, 3, 10),
            gender = Gender.M,
            parent = parent,
        ).apply { id = UUID.randomUUID() }
        val activity = pt.adcca.model.Activity(
            sport = "Futsal",
            level = "PETIZES",
            season = "2026/2027",
            price = java.math.BigDecimal("30.00"),
            location = "Pavilhão",
        )
        val enrollment = pt.adcca.model.Enrollment(
            submission = EnrollmentSubmission(
                athlete = athlete,
                parent = parent,
                season = "2026/2027",
                consentCancel = true,
                consentData = true,
            ),
            athlete = athlete,
            activity = activity,
            status = pt.adcca.model.EnrollmentStatus.ACTIVE,
        ).apply { id = UUID.randomUUID() }
        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))

        enrollmentService.parentCancel(enrollment.id!!, "maria@example.com")

        verify(enrollmentCancellationService).cancel(enrollment)
        verify(emailService).sendEnrollmentChanges(
            parent,
            "João Silva",
            emptyList(),
            listOf("Futsal - PETIZES"),
            "2026/2027",
        )
    }
}
