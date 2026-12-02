package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.Mockito.lenient
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.anyOrNull
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.eq
import org.mockito.kotlin.isNull
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.controller.dto.AdminAthleteRequest
import pt.adcca.controller.dto.AdminEnrollmentSelectionRequest
import pt.adcca.controller.dto.AdminParentRequest
import pt.adcca.controller.dto.CreateAdminEnrollmentRequest
import pt.adcca.controller.dto.UpdateAdminEnrollmentRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SportRepository

@ExtendWith(MockitoExtension::class)
class AdminEnrollmentServiceTest {

    @Mock
    private lateinit var duplicateCheck: pt.adcca.service.identity.DuplicateCheck

    @Mock
    private lateinit var measurementService: AthleteMeasurementService

    @InjectMocks
    private lateinit var service: AdminEnrollmentService

    @Mock
    private lateinit var coachChildRule: CoachChildRule

    /** The guardians the coach-child rule says yes to (the rule itself is tested on its own). */

    private val coachChildParents = mutableListOf<Parent>()


    @org.junit.jupiter.api.BeforeEach
    fun coachChildFollowsTheTestList() {
        lenient().`when`(coachChildRule.applies(any()))
            .thenAnswer { coachChildParents.any { p -> p === it.arguments[0] } }
    }

    @Mock
    private lateinit var enrollmentSubmissionRepository: EnrollmentSubmissionRepository

    @Mock
    private lateinit var activityRepository: ActivityRepository

    @Mock
    private lateinit var athleteRepository: AthleteRepository

    @Mock
    private lateinit var parentRepository: ParentRepository

    @Mock
    private lateinit var sportRepository: SportRepository

    @Mock
    private lateinit var parentService: ParentService

    @Mock
    private lateinit var teamService: TeamService

    @Mock
    private lateinit var enrollmentRepository: EnrollmentRepository

    @Mock
    private lateinit var enrollmentStatusResolver: EnrollmentStatusResolver

    @Mock
    private lateinit var enrollmentCancellationService: EnrollmentCancellationService

    @Mock
    private lateinit var emailService: EmailService

    @Mock
    private lateinit var athleteArchivingService: AthleteArchivingService

    @Mock
    private lateinit var invoiceAdjustmentService: InvoiceAdjustmentService

    @Mock
    private lateinit var enrollmentDeletionCleanup: EnrollmentDeletionCleanup

    @Mock
    private lateinit var eventPublisher: org.springframework.context.ApplicationEventPublisher

    @Mock
    private lateinit var teamAthleteRepository: pt.adcca.repository.TeamAthleteRepository

    @Mock
    private lateinit var cancelledInvoiceNotices: CancelledInvoiceNotices

    @Mock
    private lateinit var familyChangeLog: pt.adcca.service.familychanges.FamilyChangeLogService

    @Mock
    private lateinit var coachFamilyService: CoachFamilyService

    // --- getEnrollmentsBySeason ---

    @Test
    fun `getEnrollmentsBySeason returns mapped submissions`() {
        val submission = createSubmissionWithEnrollment()

        whenever(enrollmentSubmissionRepository.findBySeason("2025/2026"))
            .thenReturn(listOf(submission))

        val result = service.getEnrollmentsBySeason("2025/2026")

        assertEquals(1, result.size)
        assertEquals(submission.id.toString(), result[0].id)
        assertEquals("Test Athlete", result[0].athlete.name)
        assertEquals("parent@example.com", result[0].parentEmail)
    }

    @Test
    fun `getEnrollmentsBySeason returns empty list when no submissions`() {
        whenever(enrollmentSubmissionRepository.findBySeason("2025/2026"))
            .thenReturn(emptyList())

        val result = service.getEnrollmentsBySeason("2025/2026")

        assertEquals(0, result.size)
    }

    // --- createAdminEnrollment ---

    @Test
    fun `createAdminEnrollment creates submission with athlete and enrollment`() {
        val season = "2025/2026"
        val parent = createParent()
        val request = createCreateRequest()
        val activity = createActivity(season)

        whenever(parentService.findOrCreate(
            email = eq("parent@example.com"),
            name = eq("Test Parent"),
            phone = eq("912345678"),
            nif = eq(null),
            cc = eq(null),
            ccValidity = eq(null),
            relation = eq(ParentRelation.MAE),
            whatsAppConsent = eq(false),
        )).thenReturn(parent)
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).apply { id = UUID.randomUUID() }
        }
        whenever(sportRepository.existsById("Futsal")).thenReturn(true)
        whenever(activityRepository.findBySeasonAndSportAndLevel(season, "Futsal", "PETIZES"))
            .thenReturn(listOf(activity))
        whenever(enrollmentStatusResolver.resolve(any())).thenReturn(EnrollmentStatus.ACTIVE)
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).apply {
                id = UUID.randomUUID()
                createdAt = Instant.now()
                enrollments.forEach { e -> if (e.id == null) e.id = UUID.randomUUID() }
            }
        }

        val result = service.createAdminEnrollment(season, request)

        assertNotNull(result.id)
        assertEquals("Test Athlete", result.athlete.name)
        assertEquals("parent@example.com", result.parentEmail)
        assertEquals(1, result.selections.size)
        assertEquals("Futsal", result.selections[0].sport)
        verify(teamService).assignAthleteToDefaultTeam(eq(activity.id!!), any())
    }

    private fun stubSubmissionSave() {
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).apply {
                id = UUID.randomUUID()
                createdAt = Instant.now()
                enrollments.forEach { e -> if (e.id == null) e.id = UUID.randomUUID() }
            }
        }
    }

    private fun existingAthlete(birthYear: Int = 2015): Athlete {
        val parent = createParent()
        return Athlete(name = "Existing", birthDate = LocalDate.of(birthYear, 3, 10), gender = Gender.M, parent = parent)
            .apply { id = UUID.randomUUID() }
    }

    @Test
    fun `createAdminEnrollment with an athleteId adds to that athlete and creates no athlete or parent`() {
        val season = "2025/2026"
        val athlete = existingAthlete()
        val activity = createActivity(season)
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findActiveByAthleteIdAndSeason(athlete.id!!, season)).thenReturn(emptyList())
        whenever(sportRepository.existsById("Futsal")).thenReturn(true)
        whenever(activityRepository.findBySeasonAndSportAndLevel(season, "Futsal", "PETIZES"))
            .thenReturn(listOf(activity))
        whenever(enrollmentStatusResolver.resolve(any())).thenReturn(EnrollmentStatus.ACTIVE)
        stubSubmissionSave()

        val result = service.createAdminEnrollment(season, createCreateRequest().copy(athleteId = athlete.id))

        assertEquals("Existing", result.athlete.name)
        verify(athleteRepository, never()).save(any<Athlete>())
        verify(parentService, never()).findOrCreate(any(), any(), any(), anyOrNull(), anyOrNull(), anyOrNull(), any(), any())
        verify(duplicateCheck, never()).afterCommit(any())
    }

    @Test
    fun `createAdminEnrollment with an athleteId keeps what the guardian answered`() {
        val season = "2025/2026"
        val athlete = existingAthlete()
        val activity = createActivity(season)
        val earlier = EnrollmentSubmission(
            athlete = athlete, parent = athlete.parent, season = season, consentCancel = true, consentData = true,
            consentImage = true,
        ).apply { createdAt = Instant.now() }
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentSubmissionRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(earlier))
        whenever(enrollmentRepository.findActiveByAthleteIdAndSeason(athlete.id!!, season)).thenReturn(emptyList())
        whenever(sportRepository.existsById("Futsal")).thenReturn(true)
        whenever(activityRepository.findBySeasonAndSportAndLevel(season, "Futsal", "PETIZES"))
            .thenReturn(listOf(activity))
        whenever(enrollmentStatusResolver.resolve(any())).thenReturn(EnrollmentStatus.ACTIVE)
        stubSubmissionSave()

        service.createAdminEnrollment(season, createCreateRequest().copy(athleteId = athlete.id))

        val saved = argumentCaptor<EnrollmentSubmission>()
        verify(enrollmentSubmissionRepository).save(saved.capture())
        assertEquals(true, saved.firstValue.consentImage)
    }

    @Test
    fun `an admin enrolment of an athlete never asked leaves the consents pending`() {
        val season = "2025/2026"
        val athlete = existingAthlete()
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentSubmissionRepository.findByAthleteId(athlete.id!!)).thenReturn(emptyList())
        whenever(enrollmentRepository.findActiveByAthleteIdAndSeason(athlete.id!!, season)).thenReturn(emptyList())
        whenever(sportRepository.existsById("Futsal")).thenReturn(true)
        whenever(activityRepository.findBySeasonAndSportAndLevel(season, "Futsal", "PETIZES"))
            .thenReturn(listOf(createActivity(season)))
        whenever(enrollmentStatusResolver.resolve(any())).thenReturn(EnrollmentStatus.ACTIVE)
        stubSubmissionSave()

        service.createAdminEnrollment(season, createCreateRequest().copy(athleteId = athlete.id))

        val saved = argumentCaptor<EnrollmentSubmission>()
        verify(enrollmentSubmissionRepository).save(saved.capture())
        assertEquals(null, saved.firstValue.consentData)
        assertEquals(true, saved.firstValue.consentsPending)
    }

    @Test
    fun `an admin enrolment with the paper form records the consents as given on paper`() {
        val season = "2025/2026"
        val athlete = existingAthlete()
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentSubmissionRepository.findByAthleteId(athlete.id!!)).thenReturn(emptyList())
        whenever(enrollmentRepository.findActiveByAthleteIdAndSeason(athlete.id!!, season)).thenReturn(emptyList())
        whenever(sportRepository.existsById("Futsal")).thenReturn(true)
        whenever(activityRepository.findBySeasonAndSportAndLevel(season, "Futsal", "PETIZES"))
            .thenReturn(listOf(createActivity(season)))
        whenever(enrollmentStatusResolver.resolve(any())).thenReturn(EnrollmentStatus.ACTIVE)
        stubSubmissionSave()

        service.createAdminEnrollment(season, createCreateRequest().copy(athleteId = athlete.id, paperConsent = true))

        val saved = argumentCaptor<EnrollmentSubmission>()
        verify(enrollmentSubmissionRepository).save(saved.capture())
        assertEquals(pt.adcca.model.ConsentSource.PAPER, saved.firstValue.consentSource)
        assertEquals(false, saved.firstValue.consentsPending)
    }

    @Test
    fun `createAdminEnrollment with an athleteId refuses an activity they are already in`() {
        val season = "2025/2026"
        val athlete = existingAthlete()
        val activity = createActivity(season)
        val current = Enrollment(
            submission = createSubmissionWithEnrollment(), athlete = athlete, activity = activity,
            status = EnrollmentStatus.ACTIVE,
        )
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findActiveByAthleteIdAndSeason(athlete.id!!, season)).thenReturn(listOf(current))

        assertThrows(BadRequestException::class.java) {
            service.createAdminEnrollment(season, createCreateRequest().copy(athleteId = athlete.id))
        }
        verify(enrollmentSubmissionRepository, never()).save(any<EnrollmentSubmission>())
    }

    @Test
    fun `an admin may place an athlete one level up but not outside the activity`() {
        val season = "2025/2026"
        val younger = existingAthlete(birthYear = 2018)
        val tooOld = existingAthlete(birthYear = 2000)
        val activity = createActivity(season).apply { birthYears = listOf(2014, 2015) }
        whenever(sportRepository.existsById("Futsal")).thenReturn(true)
        whenever(activityRepository.findBySeasonAndSportAndLevel(season, "Futsal", "PETIZES"))
            .thenReturn(listOf(activity))
        whenever(enrollmentStatusResolver.resolve(any())).thenReturn(EnrollmentStatus.ACTIVE)
        stubSubmissionSave()
        whenever(athleteRepository.findById(younger.id!!)).thenReturn(Optional.of(younger))
        whenever(athleteRepository.findById(tooOld.id!!)).thenReturn(Optional.of(tooOld))
        whenever(enrollmentRepository.findActiveByAthleteIdAndSeason(any(), any())).thenReturn(emptyList())

        service.createAdminEnrollment(season, createCreateRequest().copy(athleteId = younger.id))
        val ex = assertThrows(BadRequestException::class.java) {
            service.createAdminEnrollment(season, createCreateRequest().copy(athleteId = tooOld.id))
        }
        assertEquals("Atleta não elegível para Futsal PETIZES", ex.message)
    }

    @Test
    fun `createAdminEnrollment throws when sport is invalid`() {
        val season = "2025/2026"
        val parent = createParent()
        val request = createCreateRequest()

        whenever(parentService.findOrCreate(
            email = any(),
            name = any(),
            phone = any(),
            nif = anyOrNull(),
            cc = anyOrNull(),
            ccValidity = anyOrNull(),
            relation = any(),
            whatsAppConsent = any(),
        )).thenReturn(parent)
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).apply { id = UUID.randomUUID() }
        }
        whenever(sportRepository.existsById("Futsal")).thenReturn(false)

        assertThrows(BadRequestException::class.java) {
            service.createAdminEnrollment(season, request)
        }
    }

    @Test
    fun `createAdminEnrollment throws when activity not found for sport and level`() {
        val season = "2025/2026"
        val parent = createParent()
        val request = createCreateRequest()

        whenever(parentService.findOrCreate(
            email = any(),
            name = any(),
            phone = any(),
            nif = anyOrNull(),
            cc = anyOrNull(),
            ccValidity = anyOrNull(),
            relation = any(),
            whatsAppConsent = any(),
        )).thenReturn(parent)
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).apply { id = UUID.randomUUID() }
        }
        whenever(sportRepository.existsById("Futsal")).thenReturn(true)
        whenever(activityRepository.findBySeasonAndSportAndLevel(season, "Futsal", "PETIZES"))
            .thenReturn(emptyList())

        assertThrows(BadRequestException::class.java) {
            service.createAdminEnrollment(season, request)
        }
    }

    @Test
    fun `createAdminEnrollment persists athlete ccValidity`() {
        val season = "2025/2026"
        val parent = createParent()
        val ccValidity = LocalDate.of(2030, 6, 30)
        val request = createCreateRequest().let {
            it.copy(athlete = it.athlete.copy(ccValidity = ccValidity))
        }
        val activity = createActivity(season)
        val saved = mutableListOf<Athlete>()

        whenever(
            parentService.findOrCreate(
                email = any(), name = any(), phone = any(), nif = anyOrNull(), cc = anyOrNull(),
                ccValidity = anyOrNull(), relation = any(), whatsAppConsent = any(),
            ),
        ).thenReturn(parent)
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer {
            (it.arguments[0] as Athlete).apply { id = UUID.randomUUID() }.also(saved::add)
        }
        whenever(sportRepository.existsById("Futsal")).thenReturn(true)
        whenever(activityRepository.findBySeasonAndSportAndLevel(season, "Futsal", "PETIZES"))
            .thenReturn(listOf(activity))
        whenever(enrollmentStatusResolver.resolve(any())).thenReturn(EnrollmentStatus.ACTIVE)
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).apply {
                id = UUID.randomUUID()
                createdAt = Instant.now()
                enrollments.forEach { e -> if (e.id == null) e.id = UUID.randomUUID() }
            }
        }

        service.createAdminEnrollment(season, request)

        assertEquals(ccValidity, saved.single().ccValidity)
    }

    @Test
    fun `updateAdminEnrollment persists athlete ccValidity`() {
        val submissionId = UUID.randomUUID()
        val submission = createSubmissionWithEnrollment().apply { id = submissionId }
        val activity = createActivity("2025/2026")
        val ccValidity = LocalDate.of(2031, 1, 15)
        val request = createUpdateRequest().let {
            it.copy(athlete = it.athlete.copy(ccValidity = ccValidity))
        }

        whenever(enrollmentSubmissionRepository.findById(submissionId)).thenReturn(Optional.of(submission))
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer { it.arguments[0] }
        whenever(parentRepository.save(any<Parent>())).thenAnswer { it.arguments[0] }
        whenever(activityRepository.findBySeasonAndSportAndLevel("2025/2026", "Futsal", "PETIZES"))
            .thenReturn(listOf(activity))
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).apply {
                enrollments.forEach { e -> if (e.id == null) e.id = UUID.randomUUID() }
            }
        }

        service.updateAdminEnrollment(submissionId, request)

        assertEquals(ccValidity, submission.athlete.ccValidity)
    }

    // --- updateAdminEnrollment ---

    @Test
    fun `updateAdminEnrollment updates athlete, parent and enrollments`() {
        val submissionId = UUID.randomUUID()
        val submission = createSubmissionWithEnrollment().apply { id = submissionId }
        val activity = createActivity("2025/2026")

        val request = createUpdateRequest()

        whenever(enrollmentSubmissionRepository.findById(submissionId))
            .thenReturn(Optional.of(submission))
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer { it.arguments[0] }
        whenever(parentRepository.save(any<Parent>())).thenAnswer { it.arguments[0] }
        whenever(activityRepository.findBySeasonAndSportAndLevel("2025/2026", "Futsal", "PETIZES"))
            .thenReturn(listOf(activity))
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).apply {
                enrollments.forEach { e -> if (e.id == null) e.id = UUID.randomUUID() }
            }
        }

        val result = service.updateAdminEnrollment(submissionId, request)

        assertEquals("Updated Athlete", result.athlete.name)
        assertEquals("updated@example.com", result.parentEmail)
        verify(athleteRepository).save(any<Athlete>())
        verify(parentRepository).save(any<Parent>())
    }

    @Test
    fun `updateAdminEnrollment puts an added activity's athlete on its default team, not a kept one`() {
        // Given a submission in Futsal PETIZES, and the admin adds Futsal INFANTIS
        val submissionId = UUID.randomUUID()
        val submission = createSubmissionWithEnrollment().apply { id = submissionId }
        val kept = submission.enrollments.single().activity
        val added = createActivity("2025/2026").apply { level = "INFANTIS" }
        val request = createUpdateRequest().copy(
            selections = listOf(
                AdminEnrollmentSelectionRequest(sport = "Futsal", level = "PETIZES"),
                AdminEnrollmentSelectionRequest(sport = "Futsal", level = "INFANTIS"),
            ),
        )
        whenever(enrollmentSubmissionRepository.findById(submissionId)).thenReturn(Optional.of(submission))
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer { it.arguments[0] }
        whenever(parentRepository.save(any<Parent>())).thenAnswer { it.arguments[0] }
        whenever(activityRepository.findBySeasonAndSportAndLevel("2025/2026", "Futsal", "PETIZES"))
            .thenReturn(listOf(kept))
        whenever(activityRepository.findBySeasonAndSportAndLevel("2025/2026", "Futsal", "INFANTIS"))
            .thenReturn(listOf(added))
        whenever(enrollmentStatusResolver.resolve(added)).thenReturn(EnrollmentStatus.ACTIVE)
        whenever(enrollmentSubmissionRepository.save(any<EnrollmentSubmission>())).thenAnswer {
            (it.arguments[0] as EnrollmentSubmission).apply {
                enrollments.forEach { e -> if (e.id == null) e.id = UUID.randomUUID() }
            }
        }

        // When
        service.updateAdminEnrollment(submissionId, request)

        // Then only the added activity places the athlete
        verify(teamService).assignAthleteToDefaultTeam(added.id!!, submission.athlete.id!!)
        verify(teamService, never()).assignAthleteToDefaultTeam(eq(kept.id!!), any())
    }

    @Test
    fun `updateAdminEnrollment throws NotFoundException when submission not found`() {
        val submissionId = UUID.randomUUID()

        whenever(enrollmentSubmissionRepository.findById(submissionId))
            .thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.updateAdminEnrollment(submissionId, createUpdateRequest())
        }
    }

    // --- cancelEnrollment ---

    /** Runs what is collected for real, handing back [cancelled] as the invoices it cancelled. */
    private fun collectingCancelled(cancelled: List<CancelledInvoice> = emptyList()) {
        whenever(cancelledInvoiceNotices.collect<Any?>(any(), any()))
            .thenAnswer { it.getArgument<() -> Any?>(1)() to cancelled }
    }

    @Test
    fun `cancelEnrollment cancels, emails the removed activity and reconciles archive state`() {
        val submission = createSubmissionWithEnrollment()
        val enrollment = submission.enrollments.first()
        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        val zeroed = listOf(CancelledInvoice("2025-10", BigDecimal.ZERO))
        collectingCancelled(zeroed)

        service.cancelEnrollment(enrollment.id!!)

        verify(enrollmentCancellationService).cancel(enrollment)
        // The invoices the decisions cancelled are told in the same email, not a separate one.
        verify(emailService).sendEnrollmentChanges(
            eq(enrollment.submission.parent),
            eq(enrollment.athlete.name),
            eq(emptyList()),
            eq(listOf("Futsal - PETIZES")),
            eq("2025/2026"),
            eq(zeroed),
        )
        verify(athleteArchivingService).syncArchiveState(
            eq(enrollment.athlete.id!!), eq("2025/2026"), eq(pt.adcca.model.ArchivedReason.NO_LIVE_ENROLLMENTS), isNull(),
        )
        // The admin decided about the issued invoices in the same step, so none is left to settle.
        assertNotNull(enrollment.billingSettledAt)
    }

    @Test
    fun `cancelEnrollment throws when already cancelled`() {
        val submission = createSubmissionWithEnrollment()
        val enrollment = submission.enrollments.first().apply { status = EnrollmentStatus.CANCELLED }
        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        collectingCancelled()

        assertThrows(BadRequestException::class.java) {
            service.cancelEnrollment(enrollment.id!!)
        }
        verify(enrollmentCancellationService, never()).cancel(any())
    }

    // --- deleteAdminEnrollment ---

    @Test
    fun `deleteAdminEnrollment deletes existing submission`() {
        val submissionId = UUID.randomUUID()
        val submission = createSubmissionWithEnrollment().apply { id = submissionId }

        whenever(enrollmentSubmissionRepository.findById(submissionId))
            .thenReturn(Optional.of(submission))

        service.deleteAdminEnrollment(submissionId)

        verify(enrollmentSubmissionRepository).delete(submission)
    }

    @Test
    fun `deleteAdminEnrollment reconciles the athlete's archive state`() {
        val submission = createSubmissionWithEnrollment().apply { id = UUID.randomUUID() }
        whenever(enrollmentSubmissionRepository.findById(submission.id!!)).thenReturn(Optional.of(submission))

        service.deleteAdminEnrollment(submission.id!!)

        verify(athleteArchivingService).syncArchiveState(
            eq(submission.athlete.id!!), eq(submission.season), eq(pt.adcca.model.ArchivedReason.NO_LIVE_ENROLLMENTS), isNull(),
        )
    }

    @Test
    fun `deleteAdminEnrollment settles what points at its enrollments before deleting`() {
        val submissionId = UUID.randomUUID()
        val submission = createSubmissionWithEnrollment().apply { id = submissionId }
        val enrollment = submission.enrollments.single().apply { id = UUID.randomUUID() }
        whenever(enrollmentSubmissionRepository.findById(submissionId)).thenReturn(Optional.of(submission))

        service.deleteAdminEnrollment(submissionId)

        val order = org.mockito.Mockito.inOrder(enrollmentDeletionCleanup, enrollmentSubmissionRepository)
        order.verify(enrollmentDeletionCleanup).settle(listOf(enrollment.id!!))
        order.verify(enrollmentSubmissionRepository).delete(submission)
    }

    @Test
    fun `deleteAdminEnrollment leaves the submission alone when settling is refused`() {
        val submissionId = UUID.randomUUID()
        val submission = createSubmissionWithEnrollment().apply { id = submissionId }
        submission.enrollments.single().apply { id = UUID.randomUUID() }
        whenever(enrollmentSubmissionRepository.findById(submissionId)).thenReturn(Optional.of(submission))
        whenever(enrollmentDeletionCleanup.settle(any()))
            .thenThrow(pt.adcca.error.ConflictException(pt.adcca.error.Messages.ENROLLMENT_PAID_CANCEL_FIRST))

        assertThrows(pt.adcca.error.ConflictException::class.java) { service.deleteAdminEnrollment(submissionId) }

        verify(enrollmentSubmissionRepository, never()).delete(any<EnrollmentSubmission>())
    }

    @Test
    fun `deleteAdminEnrollment throws NotFoundException when submission not found`() {
        val submissionId = UUID.randomUUID()

        whenever(enrollmentSubmissionRepository.findById(submissionId))
            .thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.deleteAdminEnrollment(submissionId)
        }
    }

    // --- Helpers ---

    private fun createParent(): Parent {
        return Parent(
            name = "Test Parent",
            email = "parent@example.com",
            relation = ParentRelation.MAE,
        ).apply {
            id = UUID.randomUUID()
            phone = "912345678"
        }
    }

    private fun createActivity(season: String): Activity {
        return Activity(
            sport = "Futsal",
            level = "PETIZES",
            season = season,
            price = BigDecimal("30.00"),
            location = "Pavilhão",
            birthYears = (2005..2020).toList(),
        ).apply { id = UUID.randomUUID() }
    }

    private fun createSubmissionWithEnrollment(): EnrollmentSubmission {
        val parent = createParent()
        val athlete = Athlete(
            name = "Test Athlete",
            birthDate = LocalDate.of(2015, 3, 10),
            gender = Gender.M,
            parent = parent,
        ).apply { id = UUID.randomUUID() }

        val activity = createActivity("2025/2026")

        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = "2025/2026",
            consentCancel = true,
            consentData = true,
        ).apply {
            id = UUID.randomUUID()
            createdAt = Instant.now()
        }

        val enrollment = Enrollment(
            submission = submission,
            athlete = athlete,
            activity = activity,
        ).apply { id = UUID.randomUUID() }

        submission.enrollments.add(enrollment)
        return submission
    }

    private fun createCreateRequest(): CreateAdminEnrollmentRequest {
        return CreateAdminEnrollmentRequest(
            athlete = AdminAthleteRequest(
                name = "Test Athlete",
                birthDate = LocalDate.of(2015, 3, 10),
                gender = "M",
            ),
            parent = AdminParentRequest(
                name = "Test Parent",
                email = "parent@example.com",
                phone = "912345678",
                relation = "MAE",
            ),
            selections = listOf(
                AdminEnrollmentSelectionRequest(sport = "Futsal", level = "PETIZES"),
            ),
            isCoachChild = false,
        )
    }

    private fun createUpdateRequest(): UpdateAdminEnrollmentRequest {
        return UpdateAdminEnrollmentRequest(
            athlete = AdminAthleteRequest(
                name = "Updated Athlete",
                birthDate = LocalDate.of(2015, 5, 20),
                gender = "F",
            ),
            parent = AdminParentRequest(
                name = "Updated Parent",
                email = "updated@example.com",
                phone = "919876543",
                relation = "PAI",
            ),
            selections = listOf(
                AdminEnrollmentSelectionRequest(sport = "Futsal", level = "PETIZES"),
            ),
            isCoachChild = false,
        )
    }
}
