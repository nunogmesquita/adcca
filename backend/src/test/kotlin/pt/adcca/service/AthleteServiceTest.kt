package pt.adcca.service

import java.math.BigDecimal
import java.time.Clock
import java.time.Instant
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
import org.mockito.Mockito
import org.mockito.Mockito.lenient
import org.mockito.Spy
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.never
import org.mockito.kotlin.anyOrNull
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.TestClock
import pt.adcca.controller.dto.UpdateAthleteParentRequest
import pt.adcca.controller.dto.UpdateAthleteRequest
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository

@ExtendWith(MockitoExtension::class)
class AthleteServiceTest {

    @Mock
    private lateinit var duplicateCheck: pt.adcca.service.identity.DuplicateCheck


    @Mock
    private lateinit var ccExpiryService: pt.adcca.service.cc.CcExpiryService

    @Mock
    private lateinit var measurementService: AthleteMeasurementService

    @Spy
    private var clock: Clock = TestClock()

    @InjectMocks
    private lateinit var athleteService: AthleteService

    @Mock
    private lateinit var coachChildRule: CoachChildRule

    @Mock
    private lateinit var parentService: ParentService

    /** The guardians the coach-child rule says yes to (the rule itself is tested on its own). */

    private val coachChildParents = mutableListOf<Parent>()


    @BeforeEach
    fun coachChildFollowsTheTestList() {
        lenient().`when`(coachChildRule.applies(any()))
            .thenAnswer { coachChildParents.any { p -> p === it.arguments[0] } }
        // Fee amounts are pinned by MonthlyFeeReadersIT; here every athlete has none.
        lenient().`when`(monthlyFeeService.standardFee(anyOrNull(), anyOrNull(), anyOrNull(), anyOrNull()))
            .thenReturn(StandardFee(null, emptyList()))
    }

    @Mock
    private lateinit var athleteRepository: AthleteRepository

    @Mock
    private lateinit var enrollmentSubmissionRepository: EnrollmentSubmissionRepository

    @Mock
    private lateinit var parentRepository: ParentRepository

    @Mock
    private lateinit var enrollmentRepository: pt.adcca.repository.EnrollmentRepository

    @Mock
    private lateinit var monthlyFeeService: MonthlyFeeService

    @Mock
    private lateinit var settingsService: SettingsService

    @Mock
    private lateinit var documentService: DocumentService

    @Mock
    private lateinit var familyChangeLog: pt.adcca.service.familychanges.FamilyChangeLogService

    @Mock
    private lateinit var imageConsentService: ImageConsentService

    @Mock
    private lateinit var coachFamilyService: CoachFamilyService

    @BeforeEach
    fun setUp() {
        lenient().`when`(documentService.getDocuments(any(), any())).thenReturn(emptyList())
    }

    private fun createParent(
        id: UUID = UUID.randomUUID(),
        name: String = "Ana Ferreira",
        email: String = "ana@email.com",
        phone: String? = "912345678",
        relation: ParentRelation = ParentRelation.MAE,
    ): Parent {
        val parent = Parent(
            name = name,
            email = email,
            phone = phone,
            relation = relation,
        )
        parent.id = id
        parent.createdAt = Instant.now()
        parent.updatedAt = Instant.now()
        return parent
    }

    private fun createAthlete(
        id: UUID = UUID.randomUUID(),
        name: String = "Tomás Ferreira",
        birthDate: LocalDate = LocalDate.of(2017, 3, 12),
        gender: Gender = Gender.M,
        schoolYear: String? = "ANO_4",
        parent: Parent = createParent(),
        isCaldinhasStudent: Boolean = true,
        nif: String? = null,
        cc: String? = null,
        ccValidity: LocalDate? = null,
        address: String? = null,
        zipCode: String? = null,
        city: String? = null,
        phone: String? = null,
        height: Int? = null,
        weight: Int? = null,
    ): Athlete {
        val athlete = Athlete(
            name = name,
            birthDate = birthDate,
            gender = gender,
            schoolYear = schoolYear,
            nif = nif,
            cc = cc,
            ccValidity = ccValidity,
            address = address,
            zipCode = zipCode,
            city = city,
            phone = phone,
            height = height,
            weight = weight,
            isCaldinhasStudent = isCaldinhasStudent,
            parent = parent,
        )
        athlete.id = id
        athlete.createdAt = Instant.now()
        athlete.updatedAt = Instant.now()
        return athlete
    }

    private fun createSubmission(
        athlete: Athlete,
        season: String = "2026/2027",
        isCoachChild: Boolean = false,
        enrollments: List<Enrollment> = emptyList(),
    ): EnrollmentSubmission {
        if (isCoachChild) coachChildParents.add(athlete.parent)
        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = athlete.parent,
            season = season,
            consentCancel = true,
            consentData = true,
        )
        submission.id = UUID.randomUUID()
        submission.createdAt = Instant.now()
        submission.updatedAt = Instant.now()
        submission.enrollments.addAll(enrollments)
        return submission
    }

    private fun createEnrollment(
        submission: EnrollmentSubmission,
        athlete: Athlete,
        sport: String = "Futsal",
        activity: Activity = createActivity(sport),
        status: EnrollmentStatus = EnrollmentStatus.ACTIVE,
    ): Enrollment {
        val enrollment = Enrollment(
            submission = submission,
            athlete = athlete,
            activity = activity,
            status = status,
        )
        enrollment.id = UUID.randomUUID()
        enrollment.createdAt = Instant.now()
        enrollment.updatedAt = Instant.now()
        return enrollment
    }

    private fun createActivity(
        sport: String = "Xadrez",
        level: String = "BENJAMINS",
        season: String = "2026/2027",
    ): Activity {
        val activity = Activity(
            sport = sport,
            level = level,
            season = season,
            price = BigDecimal("28.00"),
            location = "Pavilhão",
        )
        activity.id = UUID.randomUUID()
        return activity
    }

    // --- getAthletes ---

    @Test
    fun `Should return all athletes with enrollment info`() {
        // Given
        val parent = createParent()
        val athlete1 = createAthlete(name = "Tomás Ferreira", parent = parent)
        val athlete2 = createAthlete(
            name = "Beatriz Ferreira",
            birthDate = LocalDate.of(2019, 7, 25),
            gender = Gender.F,
            schoolYear = "ANO_2",
            parent = parent,
        )

        val submission1 = createSubmission(athlete = athlete1)
        val enrollment1 = createEnrollment(
            submission = submission1,
            athlete = athlete1,
            sport = "Futsal",
        )
        val enrollment2 = createEnrollment(
            submission = submission1,
            athlete = athlete1,
            sport = "Xadrez",
        )
        submission1.enrollments.addAll(listOf(enrollment1, enrollment2))

        whenever(athleteRepository.findAllActive()).thenReturn(listOf(athlete1, athlete2))
        stubEnrollments(enrollment1, enrollment2)
        whenever(documentService.getPhotoUrls(any(), any()))
            .thenReturn(mapOf(athlete1.id!! to "https://s3.example.com/photo.jpg"))
        whenever(documentService.getDocumentTypes(any(), any()))
            .thenReturn(mapOf(athlete1.id!! to listOf("CITIZEN_CARD")))

        // When
        val result = athleteService.getAthletes("2026/2027")

        // Then
        assertEquals(2, result.size)

        val first = result[0]
        assertEquals("Tomás Ferreira", first.name)
        assertEquals("https://s3.example.com/photo.jpg", first.photoUrl)
        assertEquals("ANO_4", first.schoolYear)
        assertEquals("Ana Ferreira", first.parentName)
        assertEquals("ana@email.com", first.parentEmail)
        assertEquals(2, first.enrollmentCount)
        assertEquals(2, first.activeSports.size)
        assertTrue(first.activeSports.contains("Futsal"))
        assertTrue(first.activeSports.contains("Xadrez"))
        assertEquals(1, first.siblingCount)
        // The rest of the record rides along for the export.
        assertEquals(listOf("Beatriz Ferreira"), first.siblingNames)
        assertEquals(listOf("CITIZEN_CARD"), first.documentTypes)
        assertEquals(athlete1.parent.phone, first.parentPhone)
        assertEquals("ACTIVE", first.status)
        assertEquals(null, first.deletedAt)

        val second = result[1]
        assertEquals("Beatriz Ferreira", second.name)
        assertEquals(null, second.photoUrl)
        assertEquals(0, second.enrollmentCount)
        assertEquals(0, second.activeSports.size)
        assertEquals(1, second.siblingCount)
        assertEquals("INACTIVE", second.status)
    }

    @Test
    fun `getAthletes derives WAITLISTED status and includes archived when requested`() {
        val parent = createParent()
        val waitlistedAthlete = createAthlete(name = "Wait Athlete", parent = parent)
        val archivedAthlete = createAthlete(name = "Archived Athlete", parent = parent)
            .apply { deletedAt = Instant.now() }

        val submission = createSubmission(athlete = waitlistedAthlete)
        val waitEnrollment = createEnrollment(
            submission = submission,
            athlete = waitlistedAthlete,
            sport = "Voleibol",
            status = EnrollmentStatus.WAITLISTED,
        )
        submission.enrollments.add(waitEnrollment)

        whenever(athleteRepository.findAllNotErased()).thenReturn(listOf(waitlistedAthlete, archivedAthlete))
        stubEnrollments(waitEnrollment)

        val result = athleteService.getAthletes("2026/2027", includeArchived = true)

        assertEquals("WAITLISTED", result.first { it.name == "Wait Athlete" }.status)
        val archived = result.first { it.name == "Archived Athlete" }
        assertEquals("ARCHIVED", archived.status)
        assertNotNull(archived.deletedAt)
    }

    @Test
    fun `Should return empty list when no athletes exist`() {
        // Given
        whenever(athleteRepository.findAllActive()).thenReturn(emptyList())

        // When
        val result = athleteService.getAthletes("2026/2027")

        // Then
        assertEquals(0, result.size)
    }

    @Test
    fun `Should only count ACTIVE enrollments in activeSports`() {
        // Given
        val parent = createParent()
        val athlete = createAthlete(parent = parent)

        val submission = createSubmission(athlete = athlete)
        val activeEnrollment = createEnrollment(
            submission = submission,
            athlete = athlete,
            sport = "Futsal",
            status = EnrollmentStatus.ACTIVE,
        )
        val cancelledEnrollment = createEnrollment(
            submission = submission,
            athlete = athlete,
            sport = "Voleibol",
            status = EnrollmentStatus.CANCELLED,
        )
        submission.enrollments.addAll(listOf(activeEnrollment, cancelledEnrollment))

        whenever(athleteRepository.findAllActive()).thenReturn(listOf(athlete))
        stubEnrollments(activeEnrollment, cancelledEnrollment)

        // When
        val result = athleteService.getAthletes("2026/2027")

        // Then
        assertEquals(1, result.size)
        assertEquals(2, result[0].enrollmentCount) // total enrollments
        assertEquals(1, result[0].activeSports.size) // only ACTIVE sports
        assertEquals("Futsal", result[0].activeSports[0])
    }

    @Test
    fun `Should deduplicate sports in activeSports list`() {
        // Given
        val parent = createParent()
        val athlete = createAthlete(parent = parent)

        val submission = createSubmission(athlete = athlete)
        val enrollment1 = createEnrollment(submission = submission, athlete = athlete, sport = "Futsal")
        val enrollment2 = createEnrollment(submission = submission, athlete = athlete, sport = "Futsal")
        submission.enrollments.addAll(listOf(enrollment1, enrollment2))

        whenever(athleteRepository.findAllActive()).thenReturn(listOf(athlete))
        stubEnrollments(enrollment1, enrollment2)

        // When
        val result = athleteService.getAthletes("2026/2027")

        // Then
        assertEquals(1, result[0].activeSports.size)
        assertEquals("Futsal", result[0].activeSports[0])
    }

    @Test
    fun `an athlete's sports and futsal level are the season's, and none before they renew`() {
        // Given
        val parent = createParent()
        val renewed = createAthlete(name = "Renewed", parent = parent)
        val notRenewed = createAthlete(name = "Not Renewed", parent = parent)
        fun enrolled(athlete: Athlete, sport: String, level: String, season: String) = createEnrollment(
            submission = createSubmission(athlete = athlete, season = season),
            athlete = athlete,
            activity = createActivity(sport, level, season),
        )

        whenever(athleteRepository.findAllActive()).thenReturn(listOf(renewed, notRenewed))
        stubEnrollments(
            enrolled(renewed, "Futsal", "PETIZES", "2025/2026"),
            enrolled(renewed, "Xadrez", "INICIADOS", "2025/2026"),
            enrolled(renewed, "Futsal", "BENJAMINS", "2026/2027"),
            enrolled(notRenewed, "Futsal", "PETIZES", "2025/2026"),
        )

        // When
        val (first, second) = athleteService.getAthletes("2026/2027")

        // Then
        assertEquals(listOf("Futsal"), first.activeSports)
        assertEquals("BENJAMINS", first.futsalLevel)
        assertEquals("ACTIVE", first.status)
        assertEquals(emptyList<String>(), second.activeSports)
        assertEquals(null, second.futsalLevel)
        assertEquals("INACTIVE", second.status)
        // The count is still of every enrolment they ever had.
        assertEquals(1, second.enrollmentCount)
    }

    @Test
    fun `getAthletes with season scopes to that season's submissions`() {
        // Given
        val parent = createParent()
        val athlete = createAthlete(name = "Season Athlete", parent = parent)

        val submission = createSubmission(athlete = athlete, season = "2024/2025")
        // A quit athlete: enrollment cancelled but submission for the season persists.
        val cancelled = createEnrollment(
            submission = submission,
            athlete = athlete,
            sport = "Futsal",
            status = EnrollmentStatus.CANCELLED,
        )
        submission.enrollments.add(cancelled)

        whenever(athleteRepository.findAllBySeason("2024/2025")).thenReturn(listOf(athlete))
        stubEnrollments(cancelled)

        // When
        val result = athleteService.getAthletes("2024/2025", historical = true)

        // Then — athlete still present in their season despite all enrollments cancelled
        assertEquals(1, result.size)
        assertEquals("Season Athlete", result[0].name)
        assertEquals("INACTIVE", result[0].status)
        verify(athleteRepository).findAllBySeason("2024/2025")
    }

    @Test
    fun `getAthletes for the active season also lists athletes with no enrollment in it`() {
        val athlete = createAthlete(name = "No Enrollment Athlete")
        whenever(athleteRepository.findAllActive()).thenReturn(listOf(athlete))
        stubEnrollments()

        val result = athleteService.getAthletes("2026/2027")

        assertEquals(listOf("No Enrollment Athlete"), result.map { it.name })
        verify(athleteRepository).findAllActive()
    }

    @Test
    fun `getAthletes for the active season with archived lists every one, signed up in it or not`() {
        // Given
        val parent = createParent()
        val athlete = createAthlete(name = "Archived Athlete", parent = parent)
            .apply { deletedAt = Instant.now() }

        whenever(athleteRepository.findAllNotErased()).thenReturn(listOf(athlete))

        // When
        val result = athleteService.getAthletes("2024/2025", includeArchived = true)

        // Then
        assertEquals(1, result.size)
        assertEquals("ARCHIVED", result[0].status)
        verify(athleteRepository, never()).findAllBySeason(any())
    }

    // --- getAthleteById ---

    @Test
    fun `Should return athlete detail with full info`() {
        // Given
        val athleteId = UUID.randomUUID()
        val parent = createParent(
            name = "Ana Ferreira",
            email = "ana@email.com",
            phone = "912345678",
            relation = ParentRelation.MAE,
        )
        val athlete = createAthlete(
            id = athleteId,
            name = "Diogo Mendes",
            birthDate = LocalDate.of(2012, 6, 14),
            gender = Gender.M,
            schoolYear = "ANO_9",
            nif = "999888777",
            cc = "987654321ZZ1",
            ccValidity = LocalDate.of(2030, 12, 31),
            address = "Av. da Liberdade, 100",
            zipCode = "4700-001",
            city = "Guimarães",
            phone = "916333444",
            height = 172,
            weight = 62,
            isCaldinhasStudent = false,
            parent = parent,
        )

        val activity = createActivity(sport = "Xadrez", level = "COMPETICAO")
        val submission = createSubmission(
            athlete = athlete,
            season = "2026/2027",
            isCoachChild = false,
        )
        val enrollment = createEnrollment(
            submission = submission,
            athlete = athlete,
            sport = "Xadrez",
            activity = activity,
            status = EnrollmentStatus.ACTIVE,
        )
        submission.enrollments.add(enrollment)

        whenever(athleteRepository.findById(athleteId)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.findByParentId(parent.id!!)).thenReturn(listOf(athlete))
        whenever(athleteRepository.findAllById(emptySet<UUID>())).thenReturn(emptyList())
        whenever(enrollmentSubmissionRepository.findByAthleteId(athleteId)).thenReturn(listOf(submission))

        // When
        val result = athleteService.getAthleteById(athleteId)

        // Then
        assertEquals("Diogo Mendes", result.name)
        assertEquals("2012-06-14", result.birthDate)
        assertEquals("M", result.gender)
        assertEquals("ANO_9", result.schoolYear)
        assertEquals("999888777", result.nif)
        assertEquals("987654321ZZ1", result.cc)
        assertEquals("2030-12-31", result.ccValidity)
        assertEquals("Av. da Liberdade, 100", result.address)
        assertEquals("4700-001", result.zipCode)
        assertEquals("Guimarães", result.city)
        assertEquals("916333444", result.phone)
        assertEquals(172, result.height)
        assertEquals(62, result.weight)
        assertEquals(false, result.isCaldinhasStudent)

        // Parent info
        assertEquals("Ana Ferreira", result.parent.name)
        assertEquals("ana@email.com", result.parent.email)
        assertEquals("912345678", result.parent.phone)
        assertEquals("MAE", result.parent.relation)

        // Enrollment history
        assertEquals(1, result.enrollmentHistory.size)
        val entry = result.enrollmentHistory[0]
        assertEquals("2026/2027", entry.season)
        assertEquals(1, entry.selections.size)
        assertEquals("Xadrez", entry.selections[0].sport)
        assertEquals("COMPETICAO", entry.selections[0].level)
        assertEquals("ACTIVE", entry.selections[0].status)
        assertNotNull(entry.selections[0].activityId) // activity was assigned

        // Documents
        assertEquals(0, result.documents.size)
    }

    @Test
    fun `Should throw NotFoundException for unknown athlete ID`() {
        // Given
        val unknownId = UUID.randomUUID()
        whenever(athleteRepository.findById(unknownId)).thenReturn(Optional.empty())

        // When / Then
        assertThrows(NotFoundException::class.java) {
            athleteService.getAthleteById(unknownId)
        }
    }

    @Test
    fun `Should return athlete with no enrollments`() {
        // Given
        val athleteId = UUID.randomUUID()
        val parent = createParent()
        val athlete = createAthlete(
            id = athleteId,
            name = "Carolina Almeida",
            parent = parent,
        )

        whenever(athleteRepository.findById(athleteId)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.findByParentId(parent.id!!)).thenReturn(listOf(athlete))
        whenever(athleteRepository.findAllById(emptySet<UUID>())).thenReturn(emptyList())
        whenever(enrollmentSubmissionRepository.findByAthleteId(athleteId)).thenReturn(emptyList())

        // When
        val result = athleteService.getAthleteById(athleteId)

        // Then
        assertEquals("Carolina Almeida", result.name)
        assertEquals(0, result.enrollmentHistory.size)
        assertEquals(0, result.documents.size)
        assertEquals(0, result.siblings.size)
    }

    @Test
    fun `Should return siblings for athlete with shared parent`() {
        // Given
        val parent = createParent(name = "Ana Ferreira", email = "ana@email.com")
        val athleteId = UUID.randomUUID()
        val siblingId = UUID.randomUUID()

        val athlete = createAthlete(
            id = athleteId,
            name = "Tomás Ferreira",
            birthDate = LocalDate.of(2017, 3, 12),
            schoolYear = "ANO_4",
            parent = parent,
        )
        val sibling = createAthlete(
            id = siblingId,
            name = "Beatriz Ferreira",
            birthDate = LocalDate.of(2019, 7, 25),
            gender = Gender.F,
            schoolYear = "ANO_2",
            parent = parent,
        )

        whenever(athleteRepository.findById(athleteId)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.findByParentId(parent.id!!)).thenReturn(listOf(athlete, sibling))
        whenever(athleteRepository.findAllById(setOf(siblingId))).thenReturn(listOf(sibling))
        whenever(enrollmentSubmissionRepository.findByAthleteId(athleteId)).thenReturn(emptyList())

        // When
        val result = athleteService.getAthleteById(athleteId)

        // Then
        assertEquals(1, result.siblings.size)
        assertEquals("Beatriz Ferreira", result.siblings[0].name)
        assertEquals("2019-07-25", result.siblings[0].birthDate)
        assertEquals("F", result.siblings[0].gender)
        assertEquals("ANO_2", result.siblings[0].schoolYear)
    }

    @Test
    fun `Should return multiple siblings for athlete with shared parent`() {
        // Given
        val parent = createParent(name = "Marta Costa", email = "marta@email.com")
        val athleteId = UUID.randomUUID()

        val athlete = createAthlete(
            id = athleteId,
            name = "Inês Costa",
            parent = parent,
        )
        val sibling1 = createAthlete(
            id = UUID.randomUUID(),
            name = "Francisco Costa",
            parent = parent,
        )
        val sibling2 = createAthlete(
            id = UUID.randomUUID(),
            name = "Miguel Costa",
            parent = parent,
        )

        whenever(athleteRepository.findById(athleteId)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.findByParentId(parent.id!!)).thenReturn(listOf(athlete, sibling1, sibling2))
        whenever(athleteRepository.findAllById(setOf(sibling1.id!!, sibling2.id!!))).thenReturn(listOf(sibling1, sibling2))
        whenever(enrollmentSubmissionRepository.findByAthleteId(athleteId)).thenReturn(emptyList())

        // When
        val result = athleteService.getAthleteById(athleteId)

        // Then
        assertEquals(2, result.siblings.size)
        val siblingNames = result.siblings.map { it.name }
        assertTrue(siblingNames.contains("Francisco Costa"))
        assertTrue(siblingNames.contains("Miguel Costa"))
    }

    // --- linkSibling ---

    @Test
    fun `Should link two athletes as siblings`() {
        // Given
        val parent1 = createParent(name = "Ana Ferreira", email = "ana@email.com")
        val parent2 = createParent(name = "Rui Santos", email = "rui@email.com")
        val athleteId = UUID.randomUUID()
        val siblingId = UUID.randomUUID()

        val athlete = createAthlete(id = athleteId, name = "Tomás Ferreira", parent = parent1)
        val sibling = createAthlete(id = siblingId, name = "Beatriz Santos", parent = parent2)

        whenever(athleteRepository.findById(athleteId)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.findById(siblingId)).thenReturn(Optional.of(sibling))
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer { it.arguments[0] }
        whenever(athleteRepository.findByParentId(parent1.id!!)).thenReturn(listOf(athlete))
        whenever(athleteRepository.findAllById(setOf(siblingId))).thenReturn(listOf(sibling))
        whenever(enrollmentSubmissionRepository.findByAthleteId(athleteId)).thenReturn(emptyList())

        // When
        val result = athleteService.linkSibling(athleteId, siblingId)

        // Then
        assertTrue(athlete.siblings.contains(sibling))
        assertTrue(sibling.siblings.contains(athlete))
        verify(athleteRepository).save(athlete)
        verify(athleteRepository).save(sibling)
        assertEquals(1, result.siblings.size)
        assertEquals("Beatriz Santos", result.siblings[0].name)
    }

    @Test
    fun `Should throw BadRequestException when linking athlete to itself`() {
        // Given
        val athleteId = UUID.randomUUID()

        // When / Then
        assertThrows(pt.adcca.error.BadRequestException::class.java) {
            athleteService.linkSibling(athleteId, athleteId)
        }
    }

    @Test
    fun `Should throw NotFoundException when linking with unknown athlete`() {
        // Given
        val athleteId = UUID.randomUUID()
        val unknownId = UUID.randomUUID()
        val parent = createParent()
        val athlete = createAthlete(id = athleteId, parent = parent)

        whenever(athleteRepository.findById(athleteId)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.findById(unknownId)).thenReturn(Optional.empty())

        // When / Then
        assertThrows(NotFoundException::class.java) {
            athleteService.linkSibling(athleteId, unknownId)
        }
    }

    @Test
    fun `Should deduplicate siblings from explicit link and shared parent`() {
        // Given
        val parent = createParent(name = "Ana Ferreira", email = "ana@email.com")
        val athleteId = UUID.randomUUID()
        val siblingId = UUID.randomUUID()

        val athlete = createAthlete(id = athleteId, name = "Tomás Ferreira", parent = parent)
        val sibling = createAthlete(id = siblingId, name = "Beatriz Ferreira", parent = parent)
        // sibling is both in the explicit set AND shares the same parent
        athlete.siblings.add(sibling)

        whenever(athleteRepository.findById(athleteId)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.findByParentId(parent.id!!)).thenReturn(listOf(athlete, sibling))
        whenever(athleteRepository.findAllById(setOf(siblingId))).thenReturn(listOf(sibling))
        whenever(enrollmentSubmissionRepository.findByAthleteId(athleteId)).thenReturn(emptyList())

        // When
        val result = athleteService.getAthleteById(athleteId)

        // Then — sibling appears only once despite being in both sources
        assertEquals(1, result.siblings.size)
        assertEquals("Beatriz Ferreira", result.siblings[0].name)
    }

    // --- unlinkSibling ---

    @Test
    fun `Should unlink two athletes that were explicitly linked`() {
        // Given
        val parent1 = createParent(name = "Ana Ferreira", email = "ana@email.com")
        val parent2 = createParent(name = "Rui Santos", email = "rui@email.com")
        val athleteId = UUID.randomUUID()
        val siblingId = UUID.randomUUID()

        val athlete = createAthlete(id = athleteId, name = "Tomás Ferreira", parent = parent1)
        val sibling = createAthlete(id = siblingId, name = "Beatriz Santos", parent = parent2)
        athlete.siblings.add(sibling)
        sibling.siblings.add(athlete)

        whenever(athleteRepository.findById(athleteId)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.findById(siblingId)).thenReturn(Optional.of(sibling))
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer { it.arguments[0] }
        whenever(athleteRepository.findByParentId(parent1.id!!)).thenReturn(listOf(athlete))
        whenever(athleteRepository.findAllById(emptySet<UUID>())).thenReturn(emptyList())
        whenever(enrollmentSubmissionRepository.findByAthleteId(athleteId)).thenReturn(emptyList())

        // When
        val result = athleteService.unlinkSibling(athleteId, siblingId)

        // Then
        assertTrue(athlete.siblings.isEmpty())
        assertTrue(sibling.siblings.isEmpty())
        verify(athleteRepository).save(athlete)
        verify(athleteRepository).save(sibling)
        assertEquals(0, result.siblings.size)
    }

    @Test
    fun `Should throw NotFoundException when unlinking with unknown athlete`() {
        // Given
        val athleteId = UUID.randomUUID()
        val unknownId = UUID.randomUUID()
        val parent = createParent()
        val athlete = createAthlete(id = athleteId, parent = parent)

        whenever(athleteRepository.findById(athleteId)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.findById(unknownId)).thenReturn(Optional.empty())

        // When / Then
        assertThrows(NotFoundException::class.java) {
            athleteService.unlinkSibling(athleteId, unknownId)
        }
    }

    @Test
    fun `Should list the newest enrolment first, with its activities by name`() {
        // Given
        val athlete = createAthlete()
        fun sent(season: String, at: String, vararg activities: Pair<String, String>) =
            createSubmission(athlete, season).apply {
                createdAt = Instant.parse(at)
                activities.mapTo(enrollments) { (sport, level) ->
                    createEnrollment(this, athlete, activity = createActivity(sport, level))
                }
            }
        val renewed = sent("2026/2027", "2026-08-20T10:00:00Z", "Xadrez" to "Todos", "Futsal" to "Infantis")
        val first = sent("2025/2026", "2025-09-01T10:00:00Z", "Futsal" to "Benjamins")

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentSubmissionRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(first, renewed))

        // When
        val history = athleteService.getAthleteById(athlete.id!!).enrollmentHistory

        // Then
        assertEquals(listOf("2026/2027", "2025/2026"), history.map { it.season })
        assertEquals(listOf("Futsal", "Xadrez"), history.first().selections.map { it.sport })
    }

    // --- updateAthlete ---

    @Test
    fun `Should update athlete and parent fields`() {
        // Given
        val athleteId = UUID.randomUUID()
        val parent = createParent(
            name = "Old Name",
            email = "old@email.com",
        )
        val athlete = createAthlete(
            id = athleteId,
            name = "Old Athlete",
            parent = parent,
        )

        val request = UpdateAthleteRequest(
            name = "New Athlete Name",
            birthDate = LocalDate.of(2016, 5, 20),
            gender = "F",
            schoolYear = "ANO_5",
            nif = "111222333",
            cc = "123456780ZZ0",
            address = "Rua Nova, 10",
            zipCode = "4710-200",
            city = "Braga",
            phone = "918765432",
            height = 135,
            weight = 30,
            isCaldinhasStudent = true,
            parent = UpdateAthleteParentRequest(
                name = "New Parent Name",
                email = "new.parent@email.com",
                phone = "929876543",
                nif = "998877665",
                cc = "123456789ZZ1",
                relation = "PAI",
                whatsAppConsent = true,
            ),
        )

        whenever(athleteRepository.findById(athleteId)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.findByParentId(parent.id!!)).thenReturn(listOf(athlete))
        whenever(athleteRepository.findAllById(emptySet<UUID>())).thenReturn(emptyList())
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer { it.arguments[0] }
        whenever(parentRepository.save(any<Parent>())).thenAnswer { it.arguments[0] }
        whenever(enrollmentSubmissionRepository.findByAthleteId(athleteId)).thenReturn(emptyList())

        // When
        val result = athleteService.updateAthlete(id = athleteId, request = request)

        // Then
        assertEquals("New Athlete Name", result.name)
        assertEquals("2016-05-20", result.birthDate)
        assertEquals("F", result.gender)
        assertEquals("ANO_5", result.schoolYear)
        assertEquals("111222333", result.nif)
        assertEquals("123456780ZZ0", result.cc)
        assertEquals("Rua Nova, 10", result.address)
        assertEquals("4710-200", result.zipCode)
        assertEquals("Braga", result.city)
        assertEquals("918765432", result.phone)
        assertEquals(135, result.height)
        assertEquals(30, result.weight)
        assertEquals(true, result.isCaldinhasStudent)

        assertEquals("New Parent Name", result.parent.name)
        assertEquals("new.parent@email.com", result.parent.email)
        assertEquals("929876543", result.parent.phone)
        assertEquals("998877665", result.parent.nif)
        assertEquals("123456789ZZ1", result.parent.cc)
        assertEquals("PAI", result.parent.relation)
        assertEquals(true, result.parent.whatsAppConsent)

        verify(athleteRepository).save(athlete)
        verify(parentRepository).save(parent)
    }

    @Test
    fun `Should throw NotFoundException when updating non-existent athlete`() {
        // Given
        val unknownId = UUID.randomUUID()
        whenever(athleteRepository.findById(unknownId)).thenReturn(Optional.empty())

        val request = UpdateAthleteRequest(
            name = "Name",
            birthDate = LocalDate.of(2016, 1, 1),
            gender = "M",
            parent = UpdateAthleteParentRequest(
                name = "Parent",
                email = "parent@email.com",
                phone = "912345678",
                relation = "PAI",
            ),
        )

        // When / Then
        assertThrows(NotFoundException::class.java) {
            athleteService.updateAthlete(id = unknownId, request = request)
        }
    }

    @Test
    fun `Should trim and normalize blank optional fields to null on update`() {
        // Given
        val athleteId = UUID.randomUUID()
        val parent = createParent()
        val athlete = createAthlete(
            id = athleteId,
            nif = "111222333",
            address = "Old Address",
            parent = parent,
        )

        val request = UpdateAthleteRequest(
            name = "  Trimmed Name  ",
            birthDate = LocalDate.of(2017, 3, 12),
            gender = "M",
            schoolYear = "ANO_4",
            nif = "",          // blank → should become null
            cc = "  ",         // whitespace → should become null
            address = "   ",   // whitespace → should become null
            zipCode = null,
            city = null,
            phone = "",        // blank → should become null
            height = null,
            weight = null,
            isCaldinhasStudent = true,
            parent = UpdateAthleteParentRequest(
                name = "  Parent Trimmed  ",
                email = "  TEST@Email.Com  ",
                phone = "912345678",
                nif = "",      // blank → should become null
                cc = null,
                relation = "MAE",
                whatsAppConsent = false,
            ),
        )

        whenever(athleteRepository.findById(athleteId)).thenReturn(Optional.of(athlete))
        whenever(athleteRepository.findByParentId(parent.id!!)).thenReturn(listOf(athlete))
        whenever(athleteRepository.findAllById(emptySet<UUID>())).thenReturn(emptyList())
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer { it.arguments[0] }
        whenever(parentRepository.save(any<Parent>())).thenAnswer { it.arguments[0] }
        whenever(enrollmentSubmissionRepository.findByAthleteId(athleteId)).thenReturn(emptyList())

        // When
        val result = athleteService.updateAthlete(id = athleteId, request = request)

        // Then
        assertEquals("Trimmed Name", result.name)
        assertEquals(null, result.nif)
        assertEquals(null, result.cc)
        assertEquals(null, result.address)
        assertEquals(null, result.phone)

        assertEquals("Parent Trimmed", result.parent.name)
        assertEquals("test@email.com", result.parent.email) // lowercased + trimmed
        assertEquals(null, result.parent.nif)
    }

    @Test
    fun `Should create athlete with parent data`() {
        val parentId = UUID.randomUUID()
        val athleteId = UUID.randomUUID()
        val parent = createParent(id = parentId, name = "Ana Silva")

        val request = UpdateAthleteRequest(
            name = "João Silva",
            birthDate = LocalDate.of(2017, 5, 10),
            gender = "M",
            schoolYear = "ANO_4",
            isCaldinhasStudent = true,
            parent = UpdateAthleteParentRequest(
                name = "Ana Silva",
                email = "ana@test.com",
                phone = "912345678",
                relation = "MAE",
                whatsAppConsent = true,
            ),
        )

        whenever(parentService.createParentEntity(request.parent!!)).thenReturn(parent)
        whenever(athleteRepository.save(any<Athlete>())).thenAnswer { invocation ->
            (invocation.arguments[0] as Athlete).also { it.id = athleteId; it.createdAt = Instant.now(); it.updatedAt = Instant.now() }
        }
        whenever(athleteRepository.findById(athleteId)).thenReturn(Optional.of(
            Athlete(name = "João Silva", birthDate = LocalDate.of(2017, 5, 10), gender = Gender.M, schoolYear = "ANO_4", isCaldinhasStudent = true, parent = parent).also {
                it.id = athleteId; it.createdAt = Instant.now(); it.updatedAt = Instant.now()
            },
        ))
        whenever(enrollmentSubmissionRepository.findByAthleteId(athleteId)).thenReturn(emptyList())
        whenever(athleteRepository.findByParentId(parentId)).thenReturn(emptyList())
        lenient().`when`(documentService.getDocuments(any(), any())).thenReturn(emptyList())

        val result = athleteService.createAthlete(request)

        assertNotNull(result)
        assertEquals("João Silva", result.name)
    }

    /** getAthletes loads every listed athlete's enrollments in one query. */
    private fun stubEnrollments(vararg enrollments: Enrollment) {
        whenever(enrollmentRepository.findByAthleteIdIn(any())).thenReturn(enrollments.toList())
    }
}
