package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.anyOrNull
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.controller.dto.AdminAthleteRequest
import pt.adcca.controller.dto.AdminEnrollmentSelectionRequest
import pt.adcca.controller.dto.AdminParentRequest
import pt.adcca.controller.dto.CreateAdminEnrollmentRequest
import pt.adcca.controller.dto.UpdateAdminEnrollmentRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Level
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.Location
import pt.adcca.model.enums.ParentRelation
import pt.adcca.model.enums.Program
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.LevelRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.SportRepository
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.Optional
import java.util.UUID

class ActivityServiceTest {

    private val activityRepository: ActivityRepository = mock()
    private val enrollmentSubmissionRepository: EnrollmentSubmissionRepository = mock()
    private val enrollmentRepository: EnrollmentRepository = mock()
    private val levelRepository: LevelRepository = mock()
    private val seasonRepository: SeasonRepository = mock()
    private val coachRepository: CoachRepository = mock()
    private val parentRepository: ParentRepository = mock()
    private val athleteRepository: AthleteRepository = mock()
    private val teamService: TeamService = mock()
    private val sportRepository: SportRepository = mock()
    private val parentService: ParentService = mock()

    private val service = ActivityService(
        activityRepository = activityRepository,
        enrollmentSubmissionRepository = enrollmentSubmissionRepository,
        enrollmentRepository = enrollmentRepository,
        levelRepository = levelRepository,
        seasonRepository = seasonRepository,
        coachRepository = coachRepository,
        parentRepository = parentRepository,
        athleteRepository = athleteRepository,
        teamService = teamService,
        sportRepository = sportRepository,
        parentService = parentService,
    )

    private fun createActivity(id: UUID, code: String, sport: String, levelName: String): Activity {
        val level = Level(sport = sport, name = levelName, groupKey = levelName.uppercase(), displayOrder = 1)
        val activity = Activity(
            sport = sport,
            level = level,
            season = "2026/2027",
            price = BigDecimal("27.00"),
            location = Location.PAVILHAO,
        )
        activity.id = id
        return activity
    }

    @Test
    fun `Should return activities by season`() {
        // Given
        val activities = listOf(
            createActivity(UUID.randomUUID(), "FUT1", "FUTSAL", "Petizes"),
            createActivity(UUID.randomUUID(), "VOL1", "VOLEIBOL", "Minis A"),
        )
        whenever(activityRepository.findBySeason("2026/2027")).thenReturn(activities)

        // When
        val result = service.getActivitiesBySeason("2026/2027")

        // Then
        assertEquals(2, result.size)
    }

    @Test
    fun `Should return empty list for unknown season`() {
        // Given
        whenever(activityRepository.findBySeason("2030/2031")).thenReturn(emptyList())

        // When
        val result = service.getActivitiesBySeason("2030/2031")

        // Then
        assertEquals(0, result.size)
    }

    @Test
    fun `Should return activity by ID`() {
        // Given
        val id = UUID.randomUUID()
        val activity = createActivity(id, "FUT1", "FUTSAL", "Petizes")
        whenever(activityRepository.findByIdWithLevel(id)).thenReturn(activity)

        // When
        val result = service.getActivityById(id)

        // Then
        assertEquals("FUTSAL", result.sport)
    }

    @Test
    fun `Should create activity with insurance and annual enrollment fees`() {
        // Given
        val levelId = UUID.randomUUID()
        val level = Level(sport = "FUTSAL", name = "Petizes", groupKey = "PETIZES", displayOrder = 1)
        level.id = levelId

        whenever(levelRepository.findById(levelId)).thenReturn(Optional.of(level))
        whenever(activityRepository.save(any<Activity>())).thenAnswer { invocation ->
            (invocation.arguments[0] as Activity).also { it.id = UUID.randomUUID() }
        }

        // When
        val result = service.createActivity(
            season = "2026/2027",
            sport = "FUTSAL",
            levelId = levelId,
            schedule = emptyList(),
            coachId = null,
            price = BigDecimal("30.00"),
            location = Location.PAVILHAO,
            program = Program.REGULAR,
            birthYears = listOf(2017, 2018),
            schoolYears = listOf("ANO_4"),
            startDate = null,
            note = null,
            insuranceFee = BigDecimal("25.00"),
            annualEnrollmentFee = BigDecimal("40.00"),
        )

        // Then
        assertEquals(BigDecimal("25.00"), result.insuranceFee)
        assertEquals(BigDecimal("40.00"), result.annualEnrollmentFee)
    }

    @Test
    fun `Should create activity without insurance and annual enrollment fees`() {
        // Given
        val levelId = UUID.randomUUID()
        val level = Level(sport = "FUTSAL", name = "Petizes", groupKey = "PETIZES", displayOrder = 1)
        level.id = levelId

        whenever(levelRepository.findById(levelId)).thenReturn(Optional.of(level))
        whenever(activityRepository.save(any<Activity>())).thenAnswer { invocation ->
            (invocation.arguments[0] as Activity).also { it.id = UUID.randomUUID() }
        }

        // When
        val result = service.createActivity(
            season = "2026/2027",
            sport = "FUTSAL",
            levelId = levelId,
            schedule = emptyList(),
            coachId = null,
            price = BigDecimal("30.00"),
            location = Location.PAVILHAO,
            program = Program.REGULAR,
            birthYears = listOf(2017, 2018),
            schoolYears = listOf("ANO_4"),
            startDate = null,
            note = null,
            insuranceFee = null,
            annualEnrollmentFee = null,
        )

        // Then
        assertEquals(null, result.insuranceFee)
        assertEquals(null, result.annualEnrollmentFee)
    }

    @Test
    fun `Should update activity with insurance and annual enrollment fees`() {
        // Given
        val id = UUID.randomUUID()
        val level = Level(sport = "FUTSAL", name = "Petizes", groupKey = "PETIZES", displayOrder = 1)
        level.id = UUID.randomUUID()
        val activity = Activity(
            sport = "FUTSAL",
            level = level,
            season = "2026/2027",
            price = BigDecimal("27.00"),
            location = Location.PAVILHAO,
        )
        activity.id = id

        whenever(activityRepository.findByIdWithLevel(id)).thenReturn(activity)
        whenever(levelRepository.findById(level.id!!)).thenReturn(Optional.of(level))
        whenever(activityRepository.save(any<Activity>())).thenAnswer { it.arguments[0] }

        // When
        val result = service.updateActivity(
            id = id,
            levelId = level.id!!,
            schedule = emptyList(),
            coachId = null,
            price = BigDecimal("30.00"),
            location = Location.PAVILHAO,
            program = Program.REGULAR,
            birthYears = listOf(2017),
            schoolYears = emptyList(),
            startDate = null,
            note = null,
            insuranceFee = BigDecimal("15.50"),
            annualEnrollmentFee = BigDecimal("35.00"),
        )

        // Then
        assertEquals(BigDecimal("15.50"), result.insuranceFee)
        assertEquals(BigDecimal("35.00"), result.annualEnrollmentFee)
    }

    @Test
    fun `Should throw NotFoundException for unknown activity ID`() {
        // Given
        val id = UUID.randomUUID()
        whenever(activityRepository.findByIdWithLevel(id)).thenReturn(null)

        // When / Then
        assertThrows(NotFoundException::class.java) {
            service.getActivityById(id)
        }
    }

    // --- Admin Enrollment CRUD Tests ---

    private val validAdminAthleteRequest = AdminAthleteRequest(
        name = "Tomás Ferreira",
        birthDate = LocalDate.of(2017, 3, 12),
        gender = "M",
        schoolYear = "ANO_4",
        isCaldinhasStudent = true,
    )

    private val validAdminParentRequest = AdminParentRequest(
        name = "Ana Ferreira",
        email = "ana@example.com",
        phone = "912345678",
        relation = "MAE",
        whatsAppConsent = true,
    )

    private fun createAdminEnrollmentRequest(
        selections: List<AdminEnrollmentSelectionRequest> = listOf(
            AdminEnrollmentSelectionRequest(sport = "FUTSAL", levelGroup = "PETIZES"),
        ),
    ) = CreateAdminEnrollmentRequest(
        athlete = validAdminAthleteRequest,
        parent = validAdminParentRequest,
        selections = selections,
        hasSibling = false,
        isCoachChild = false,
        observations = "Teste",
    )

    private fun createParent(): Parent {
        val parent = Parent(
            name = "Ana Ferreira",
            email = "ana@example.com",
            phone = "912345678",
            relation = ParentRelation.MAE,
            whatsAppConsent = true,
        )
        parent.id = UUID.randomUUID()
        parent.createdAt = Instant.now()
        parent.updatedAt = Instant.now()
        return parent
    }

    private fun createAthlete(parent: Parent): Athlete {
        val athlete = Athlete(
            name = "Tomás Ferreira",
            birthDate = LocalDate.of(2017, 3, 12),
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

    private fun createSubmission(athlete: Athlete, parent: Parent): EnrollmentSubmission {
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

        return submission
    }

    @Test
    fun `Should create admin enrollment successfully`() {
        // Given
        val request = createAdminEnrollmentRequest()
        val parent = createParent()
        val athlete = createAthlete(parent)
        val submission = createSubmission(athlete, parent)

        whenever(sportRepository.existsById(any<String>())).thenReturn(true)
        whenever(parentService.findOrCreate(any(), any(), anyOrNull(), anyOrNull(), anyOrNull(), anyOrNull(), any(), any())).thenReturn(parent)
        whenever(athleteRepository.save(any<Athlete>())).thenReturn(athlete)
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenReturn(submission)

        // When
        val result = service.createAdminEnrollment(
            season = "2026/2027",
            request = request,
        )

        // Then
        assertNotNull(result.id)
        assertEquals("Tomás Ferreira", result.athlete.name)
        assertEquals("Ana Ferreira", result.parentName)
        assertEquals("ana@example.com", result.parentEmail)
        assertEquals("2026/2027", result.season)
        assertEquals(1, result.selections.size)
        assertEquals("FUTSAL", result.selections[0].sport)
    }

    @Test
    fun `Should create admin enrollment with multiple selections`() {
        // Given
        val request = createAdminEnrollmentRequest(
            selections = listOf(
                AdminEnrollmentSelectionRequest(sport = "FUTSAL", levelGroup = "PETIZES"),
                AdminEnrollmentSelectionRequest(sport = "XADREZ", levelGroup = "INICIACAO"),
            ),
        )
        val parent = createParent()
        val athlete = createAthlete(parent)
        val submission = createSubmission(athlete, parent)
        // Add second enrollment to submission for response
        val secondEnrollment = Enrollment(
            submission = submission,
            athlete = athlete,
            sport = "XADREZ",
            levelGroup = "INICIACAO",
        )
        secondEnrollment.id = UUID.randomUUID()
        secondEnrollment.createdAt = Instant.now()
        secondEnrollment.updatedAt = Instant.now()
        submission.enrollments.add(secondEnrollment)

        whenever(sportRepository.existsById(any<String>())).thenReturn(true)
        whenever(parentService.findOrCreate(any(), any(), anyOrNull(), anyOrNull(), anyOrNull(), anyOrNull(), any(), any())).thenReturn(parent)
        whenever(athleteRepository.save(any<Athlete>())).thenReturn(athlete)
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenReturn(submission)

        // When
        val result = service.createAdminEnrollment(
            season = "2026/2027",
            request = request,
        )

        // Then
        assertEquals(2, result.selections.size)
    }

    @Test
    fun `Should reuse existing parent when creating admin enrollment`() {
        // Given
        val request = createAdminEnrollmentRequest()
        val existingParent = createParent()
        val athlete = createAthlete(existingParent)
        val submission = createSubmission(athlete, existingParent)

        whenever(sportRepository.existsById(any<String>())).thenReturn(true)
        whenever(parentService.findOrCreate(any(), any(), anyOrNull(), anyOrNull(), anyOrNull(), anyOrNull(), any(), any())).thenReturn(existingParent)
        whenever(athleteRepository.save(any<Athlete>())).thenReturn(athlete)
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenReturn(submission)

        // When
        val result = service.createAdminEnrollment(
            season = "2026/2027",
            request = request,
        )

        // Then
        assertNotNull(result.id)
        verify(parentService).findOrCreate(any(), any(), anyOrNull(), anyOrNull(), anyOrNull(), anyOrNull(), any(), any())
    }

    @Test
    fun `Should throw BadRequestException for invalid sport in admin enrollment`() {
        // Given
        val request = createAdminEnrollmentRequest(
            selections = listOf(
                AdminEnrollmentSelectionRequest(sport = "INVALID_SPORT", levelGroup = "PETIZES"),
            ),
        )
        val parent = createParent()
        val athlete = createAthlete(parent)

        whenever(sportRepository.existsById("INVALID_SPORT")).thenReturn(false)
        whenever(parentService.findOrCreate(any(), any(), anyOrNull(), anyOrNull(), anyOrNull(), anyOrNull(), any(), any())).thenReturn(parent)
        whenever(athleteRepository.save(any<Athlete>())).thenReturn(athlete)

        // When / Then
        assertThrows(BadRequestException::class.java) {
            service.createAdminEnrollment(
                season = "2026/2027",
                request = request,
            )
        }
    }

    @Test
    fun `Should update admin enrollment successfully`() {
        // Given
        val parent = createParent()
        val athlete = createAthlete(parent)
        val submission = createSubmission(athlete, parent)
        val submissionId = submission.id!!

        val updateRequest = UpdateAdminEnrollmentRequest(
            athlete = validAdminAthleteRequest.copy(name = "Tomás Updated"),
            parent = validAdminParentRequest.copy(name = "Ana Updated"),
            selections = listOf(
                AdminEnrollmentSelectionRequest(sport = "VOLEIBOL", levelGroup = "MINIS"),
            ),
            hasSibling = true,
            isCoachChild = false,
        )

        whenever(enrollmentSubmissionRepository.findById(submissionId)).thenReturn(Optional.of(submission))
        whenever(athleteRepository.save(any<Athlete>())).thenReturn(athlete)
        whenever(parentRepository.save(any<Parent>())).thenReturn(parent)
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer { it.arguments[0] }

        // When
        val result = service.updateAdminEnrollment(
            submissionId = submissionId,
            request = updateRequest,
        )

        // Then
        assertNotNull(result.id)
        verify(athleteRepository).save(athlete)
        verify(parentRepository).save(parent)
        verify(enrollmentSubmissionRepository).save(submission)
    }

    @Test
    fun `Should throw NotFoundException when updating non-existent enrollment`() {
        // Given
        val unknownId = UUID.randomUUID()
        val updateRequest = UpdateAdminEnrollmentRequest(
            athlete = validAdminAthleteRequest,
            parent = validAdminParentRequest,
            selections = listOf(
                AdminEnrollmentSelectionRequest(sport = "FUTSAL", levelGroup = "PETIZES"),
            ),
            hasSibling = false,
            isCoachChild = false,
        )

        whenever(enrollmentSubmissionRepository.findById(unknownId)).thenReturn(Optional.empty())

        // When / Then
        assertThrows(NotFoundException::class.java) {
            service.updateAdminEnrollment(
                submissionId = unknownId,
                request = updateRequest,
            )
        }
    }

    @Test
    fun `Should delete admin enrollment successfully`() {
        // Given
        val parent = createParent()
        val athlete = createAthlete(parent)
        val submission = createSubmission(athlete, parent)
        val submissionId = submission.id!!

        whenever(enrollmentSubmissionRepository.findById(submissionId)).thenReturn(Optional.of(submission))

        // When
        service.deleteAdminEnrollment(submissionId)

        // Then
        verify(enrollmentSubmissionRepository).delete(submission)
    }

    @Test
    fun `Should throw NotFoundException when deleting non-existent enrollment`() {
        // Given
        val unknownId = UUID.randomUUID()
        whenever(enrollmentSubmissionRepository.findById(unknownId)).thenReturn(Optional.empty())

        // When / Then
        assertThrows(NotFoundException::class.java) {
            service.deleteAdminEnrollment(unknownId)
        }
    }
}
