package pt.adcca.service

import java.time.Instant
import java.time.LocalDate
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.Mockito.lenient
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.anyOrNull
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.controller.dto.CreateParentRequest
import pt.adcca.controller.dto.UpdateParentRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository

@ExtendWith(MockitoExtension::class)
class ParentServiceTest {
    
    @InjectMocks
    private lateinit var parentService: ParentService

    @Mock
    private lateinit var coachChildRule: CoachChildRule

    /** The guardians the coach-child rule says yes to (the rule itself is tested on its own). */

    private val coachChildParents = mutableListOf<Parent>()


    @BeforeEach
    fun coachChildFollowsTheTestList() {
        lenient().`when`(coachChildRule.applies(any()))
            .thenAnswer { coachChildParents.any { p -> p === it.arguments[0] } }
    }

    @Mock
    private lateinit var parentRepository: ParentRepository

    @Mock
    private lateinit var athleteRepository: AthleteRepository

    @Mock
    private lateinit var enrollmentRepository: pt.adcca.repository.EnrollmentRepository

    @Mock
    private lateinit var enrollmentSubmissionRepository: EnrollmentSubmissionRepository

    @Mock
    private lateinit var feeCalculationService: FeeCalculationService

    @Mock
    private lateinit var settingsService: SettingsService

    @Mock
    private lateinit var documentService: DocumentService

    @Mock
    private lateinit var pendingPurchases: PendingPurchases

    @Mock
    private lateinit var familyChangeLog: pt.adcca.service.familychanges.FamilyChangeLogService

    @Mock
    private lateinit var coGuardianRepository: pt.adcca.repository.AthleteCoGuardianRepository

    @BeforeEach
    fun setUp() {
        lenient().`when`(documentService.getDocuments(any(), any())).thenReturn(emptyList())
    }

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
    fun `fillBlankAddress gives a parent without one the address of the sign-up`() {
        val parent = createParent("Maria Silva", "maria@example.com")

        parentService.fillBlankAddress(parent, " Rua A, 1 ", "4780-035", "Santo Tirso")

        assertEquals("Rua A, 1", parent.address)
        assertEquals("4780-035", parent.postalCode)
        assertEquals("Santo Tirso", parent.city)
        verify(parentRepository).save(parent)
    }

    @Test
    fun `fillBlankAddress never overwrites an address already on file`() {
        val parent = createParent("Maria Silva", "maria@example.com").also { it.address = "Rua Antiga" }

        parentService.fillBlankAddress(parent, "Rua Nova", "4780-035", "Santo Tirso")

        assertEquals("Rua Antiga", parent.address)
        verify(parentRepository, never()).save(any<Parent>())
    }

    @Test
    fun `fillBlankAddress ignores a sign-up without an address`() {
        val parent = createParent("Maria Silva", "maria@example.com")

        parentService.fillBlankAddress(parent, "  ", "4780-035", "Santo Tirso")

        assertEquals(null, parent.address)
        verify(parentRepository, never()).save(any<Parent>())
    }

    @Test
    fun `Should return all parents with athlete info`() {
        // Given
        val parent1 = createParent("Maria Silva", "maria@example.com")
        val parent2 = createParent("João Ferreira", "joao@example.com")
        val athlete1 = createAthlete("Tomás Silva", parent1)
        val athlete2 = createAthlete("Ana Silva", parent1)
        val athlete3 = createAthlete("Pedro Ferreira", parent2)

        whenever(parentRepository.findAllActive()).thenReturn(listOf(parent1, parent2))
        whenever(athleteRepository.findByParentIdIn(any())).thenReturn(listOf(athlete1, athlete2, athlete3))

        // When
        val result = parentService.getParents()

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
        whenever(parentRepository.findAllActive()).thenReturn(emptyList())
        whenever(athleteRepository.findByParentIdIn(any())).thenReturn(emptyList())

        // When
        val result = parentService.getParents()

        // Then
        assertEquals(0, result.size)
    }

    @Test
    fun `getParents with season scopes to that season's parents`() {
        // Given
        val parent = createParent("Season Parent", "season@example.com")
        val athlete = createAthlete("Season Athlete", parent)

        whenever(parentRepository.findActiveBySeason("2024/2025")).thenReturn(listOf(parent))
        whenever(athleteRepository.findByParentIdIn(any())).thenReturn(listOf(athlete))

        // When
        val result = parentService.getParents(season = "2024/2025", historical = true)

        // Then
        assertEquals(1, result.size)
        assertEquals("Season Parent", result[0].name)
        verify(parentRepository).findActiveBySeason("2024/2025")
    }

    @Test
    fun `getParents for the active season also lists parents with no enrollment in it`() {
        val parent = createParent("No Enrollment Parent", "none@example.com")
        whenever(parentRepository.findAllActive()).thenReturn(listOf(parent))
        whenever(athleteRepository.findByParentIdIn(any())).thenReturn(emptyList())

        val result = parentService.getParents(season = "2025/2026")

        assertEquals(listOf("No Enrollment Parent"), result.map { it.name })
        verify(parentRepository).findAllActive()
    }

    @Test
    fun `getParents with season and includeDeleted uses deleted-aware query`() {
        // Given
        val parent = createParent("Archived Parent", "archived@example.com")

        whenever(parentRepository.findAllBySeason("2024/2025")).thenReturn(listOf(parent))
        whenever(athleteRepository.findByParentIdIn(any())).thenReturn(emptyList())

        // When
        val result = parentService.getParents(includeDeleted = true, season = "2024/2025", historical = true)

        // Then
        assertEquals(1, result.size)
        verify(parentRepository).findAllBySeason("2024/2025")
    }

    @Test
    fun `Should return parent detail by ID`() {
        // Given
        val parent = createParent("Maria Silva", "maria@example.com")
        val parentId = parent.id!!
        val athlete = createAthlete("Tomás Silva", parent)

        whenever(parentRepository.findActiveById(parentId)).thenReturn(Optional.of(parent))
        whenever(athleteRepository.findByParentId(parentId)).thenReturn(listOf(athlete))
        whenever(enrollmentSubmissionRepository.findByAthleteId(athlete.id!!)).thenReturn(emptyList())

        // When
        val result = parentService.getParentById(parentId)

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
            price = java.math.BigDecimal("30.00"),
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
        submission.enrollments.add(enrollment)

        whenever(parentRepository.findActiveById(parentId)).thenReturn(Optional.of(parent))
        whenever(athleteRepository.findByParentId(parentId)).thenReturn(listOf(athlete))
        whenever(enrollmentSubmissionRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(submission))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(settingsService.getSettings()).thenReturn(pt.adcca.model.AssociationSettings())
        whenever(feeCalculationService.resolveDiscountContext(any(), any())).thenReturn(
            DiscountContext(activeEnrollmentCount = 1, hasSibling = false, isCoachChild = false),
        )
        whenever(feeCalculationService.computeFeeBreakdown(
            enrollment = any(),
            settings = any(),
            hasSibling = any(),
            isCoachChild = any(),
            activeEnrollmentCount = any(),
            billingMonth = anyOrNull(),
        )).thenReturn(pt.adcca.controller.dto.FeeBreakdownResponse(
            basePrice = java.math.BigDecimal("30.00"),
            discounts = emptyList(),
            totalMonthlyFee = java.math.BigDecimal("30.00"),
        ))

        // When
        val result = parentService.getParentById(parentId)

        // Then
        assertEquals(1, result.athletes.size)
        assertEquals(listOf("Futsal"), result.athletes[0].activeSports)
    }

    @Test
    fun `Should throw NotFoundException for unknown parent ID`() {
        // Given
        val unknownId = UUID.randomUUID()
        whenever(parentRepository.findActiveById(unknownId)).thenReturn(Optional.empty())

        // When / Then
        assertThrows(NotFoundException::class.java) {
            parentService.getParentById(unknownId)
        }
    }

    @Test
    fun `Should return parent with no athletes`() {
        // Given
        val parent = createParent("Maria Silva", "maria@example.com")
        val parentId = parent.id!!

        whenever(parentRepository.findActiveById(parentId)).thenReturn(Optional.of(parent))
        whenever(athleteRepository.findByParentId(parentId)).thenReturn(emptyList())
        whenever(settingsService.getSettings()).thenReturn(pt.adcca.model.AssociationSettings())

        // When
        val result = parentService.getParentById(parentId)

        // Then
        assertEquals("Maria Silva", result.name)
        assertEquals(0, result.athletes.size)
    }

    @Test
    fun `Should create parent successfully`() {
        // Given
        val request = CreateParentRequest(
            name = "Ana Costa",
            email = "ana@example.com",
            phone = "912345678",
            nif = "123456789",
            cc = null,
            relation = "MAE",
            whatsAppConsent = true,
        )

        whenever(parentRepository.findByEmailIncludingDeleted("ana@example.com")).thenReturn(Optional.empty())
        whenever(parentRepository.save(any<Parent>())).thenAnswer { invocation ->
            (invocation.arguments[0] as Parent).also {
                it.id = UUID.randomUUID()
                it.createdAt = Instant.now()
                it.updatedAt = Instant.now()
            }
        }
        whenever(athleteRepository.findByParentId(any())).thenReturn(emptyList())

        // When
        val result = parentService.createParent(request)

        // Then
        assertEquals("Ana Costa", result.name)
        assertEquals("ana@example.com", result.email)
        assertEquals("912345678", result.phone)
        assertEquals("123456789", result.nif)
        assertEquals("MAE", result.relation)
        assertEquals(true, result.whatsAppConsent)
    }

    @Test
    fun `Should throw BadRequestException when creating parent with duplicate email`() {
        // Given
        val existingParent = createParent("Existing Parent", "ana@example.com")
        val request = CreateParentRequest(
            name = "Ana Costa",
            email = "ana@example.com",
            relation = "MAE",
        )

        whenever(parentRepository.findByEmailIncludingDeleted("ana@example.com")).thenReturn(Optional.of(existingParent))

        // When / Then
        assertThrows(BadRequestException::class.java) {
            parentService.createParent(request)
        }
    }

    @Test
    fun `Should update parent successfully`() {
        // Given
        val parent = createParent("Maria Silva", "maria@example.com")
        val parentId = parent.id!!
        val request = UpdateParentRequest(
            name = "Maria Costa",
            email = "maria.costa@example.com",
            phone = "919876543",
            nif = "987654321",
            cc = null,
            relation = "MAE",
            whatsAppConsent = false,
        )

        whenever(parentRepository.findActiveById(parentId)).thenReturn(Optional.of(parent))
        whenever(parentRepository.findByEmail("maria.costa@example.com")).thenReturn(Optional.empty())
        whenever(parentRepository.save(any<Parent>())).thenAnswer { invocation ->
            invocation.arguments[0] as Parent
        }
        whenever(athleteRepository.findByParentId(parentId)).thenReturn(emptyList())

        // When
        val result = parentService.updateParent(parentId, request)

        // Then
        assertEquals("Maria Costa", result.name)
        assertEquals("maria.costa@example.com", result.email)
        assertEquals("919876543", result.phone)
        assertEquals("987654321", result.nif)
        assertEquals("MAE", result.relation)
        assertEquals(false, result.whatsAppConsent)
    }

    @Test
    fun `Should throw BadRequestException when updating parent email to existing one`() {
        // Given
        val parent = createParent("Maria Silva", "maria@example.com")
        val otherParent = createParent("Ana Costa", "ana@example.com")
        val parentId = parent.id!!
        val request = UpdateParentRequest(
            name = "Maria Silva",
            email = "ana@example.com",
            relation = "MAE",
        )

        whenever(parentRepository.findActiveById(parentId)).thenReturn(Optional.of(parent))
        whenever(parentRepository.findByEmail("ana@example.com")).thenReturn(Optional.of(otherParent))

        // When / Then
        assertThrows(BadRequestException::class.java) {
            parentService.updateParent(parentId, request)
        }
    }

    @Test
    fun `Should allow updating parent without changing email`() {
        // Given
        val parent = createParent("Maria Silva", "maria@example.com")
        val parentId = parent.id!!
        val request = UpdateParentRequest(
            name = "Maria Silva Updated",
            email = "maria@example.com",
            relation = "MAE",
        )

        whenever(parentRepository.findActiveById(parentId)).thenReturn(Optional.of(parent))
        whenever(parentRepository.save(any<Parent>())).thenAnswer { it.arguments[0] }
        whenever(athleteRepository.findByParentId(parentId)).thenReturn(emptyList())

        // When
        val result = parentService.updateParent(parentId, request)

        // Then
        assertEquals("Maria Silva Updated", result.name)
        assertEquals("maria@example.com", result.email)
    }

    @Test
    fun `Should throw NotFoundException when updating non-existent parent`() {
        // Given
        val unknownId = UUID.randomUUID()
        val request = UpdateParentRequest(
            name = "Test",
            email = "test@example.com",
            relation = "PAI",
        )

        whenever(parentRepository.findActiveById(unknownId)).thenReturn(Optional.empty())

        // When / Then
        assertThrows(NotFoundException::class.java) {
            parentService.updateParent(unknownId, request)
        }
    }

    @Test
    fun `Should create parent with ccValidity`() {
        // Given
        val request = CreateParentRequest(
            name = "Ana Costa",
            email = "ana@example.com",
            phone = "912345678",
            nif = "123456789",
            cc = "12345678ZZ90",
            ccValidity = LocalDate.of(2030, 12, 31),
            relation = "MAE",
            whatsAppConsent = true,
        )

        whenever(parentRepository.findByEmailIncludingDeleted("ana@example.com")).thenReturn(Optional.empty())
        whenever(parentRepository.save(any<Parent>())).thenAnswer { invocation ->
            (invocation.arguments[0] as Parent).also {
                it.id = UUID.randomUUID()
                it.createdAt = Instant.now()
                it.updatedAt = Instant.now()
            }
        }
        whenever(athleteRepository.findByParentId(any())).thenReturn(emptyList())

        // When
        val result = parentService.createParent(request)

        // Then
        assertEquals("ana@example.com", result.email)
        assertEquals("2030-12-31", result.ccValidity)
    }

    @Test
    fun `Should update parent ccValidity`() {
        // Given
        val parent = createParent("Maria Silva", "maria@example.com")
        val parentId = parent.id!!
        val request = UpdateParentRequest(
            name = "Maria Silva",
            email = "maria@example.com",
            cc = "12345678ZZ90",
            ccValidity = LocalDate.of(2029, 6, 15),
            relation = "MAE",
            whatsAppConsent = true,
        )

        whenever(parentRepository.findActiveById(parentId)).thenReturn(Optional.of(parent))
        whenever(parentRepository.save(any<Parent>())).thenAnswer { it.arguments[0] }
        whenever(athleteRepository.findByParentId(parentId)).thenReturn(emptyList())

        // When
        val result = parentService.updateParent(parentId, request)

        // Then
        assertEquals("2029-06-15", result.ccValidity)
    }

    @Test
    fun `Should return ccValidity in parent detail`() {
        // Given
        val parent = createParent("Maria Silva", "maria@example.com")
        parent.cc = "12345678ZZ90"
        parent.ccValidity = LocalDate.of(2028, 3, 1)
        val parentId = parent.id!!

        whenever(parentRepository.findActiveById(parentId)).thenReturn(Optional.of(parent))
        whenever(athleteRepository.findByParentId(parentId)).thenReturn(emptyList())

        // When
        val result = parentService.getParentById(parentId)

        // Then
        assertEquals("12345678ZZ90", result.cc)
        assertEquals("2028-03-01", result.ccValidity)
    }

    // --- Soft Delete / Restore ---

    @Test
    fun `Should soft delete parent`() {
        val parent = createParent("Maria", "maria@example.com")
        val parentId = parent.id!!
        whenever(parentRepository.findByIdIncludingDeleted(parentId)).thenReturn(Optional.of(parent))
        whenever(parentRepository.save(any<Parent>())).thenAnswer { it.arguments[0] }

        parentService.softDeleteParent(parentId)

        assert(parent.deletedAt != null)
    }

    @Test
    fun `Should throw when soft deleting non-existent parent`() {
        val id = UUID.randomUUID()
        whenever(parentRepository.findByIdIncludingDeleted(id)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            parentService.softDeleteParent(id)
        }
    }

    @Test
    fun `Should restore soft deleted parent`() {
        val parent = createParent("Maria", "maria@example.com")
        parent.deletedAt = Instant.now()
        val parentId = parent.id!!
        whenever(parentRepository.findByIdIncludingDeleted(parentId)).thenReturn(Optional.of(parent))
        whenever(parentRepository.save(any<Parent>())).thenAnswer { it.arguments[0] }
        whenever(athleteRepository.findByParentId(parentId)).thenReturn(emptyList())

        val result = parentService.restoreParent(parentId)

        assertEquals("Maria", result.name)
    }

    @Test
    fun `Should throw when restoring non-existent parent`() {
        val id = UUID.randomUUID()
        whenever(parentRepository.findByIdIncludingDeleted(id)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            parentService.restoreParent(id)
        }
    }

    // --- Search Parents ---

    @Test
    fun `Should search parents by query`() {
        val parent = createParent("Maria Silva", "maria@example.com")
        whenever(parentRepository.findAllActive()).thenReturn(listOf(parent, createParent("Rui Costa", "rui@example.com")))
        whenever(athleteRepository.findByParentIdIn(any())).thenReturn(emptyList())

        val result = parentService.searchParents("maria", false)

        assertEquals(1, result.size)
        assertEquals("Maria Silva", result[0].name)
    }

    @Test
    fun `Should search parents including deleted`() {
        val parent = createParent("Maria", "maria@example.com")
        parent.deletedAt = Instant.now()
        whenever(parentRepository.findAllIncludingDeleted()).thenReturn(listOf(parent))
        whenever(athleteRepository.findByParentIdIn(any())).thenReturn(emptyList())

        val result = parentService.searchParents("maria", true)

        assertEquals(1, result.size)
    }

    @Test
    fun `finds a guardian by first and last name with middle names and accents left out`() {
        val parent = createParent("Nuno Henrique Mesquita", "nuno@example.com")
        whenever(parentRepository.findAllActive()).thenReturn(listOf(parent, createParent("Nuno Silva", "n@example.com")))
        whenever(athleteRepository.findByParentIdIn(any())).thenReturn(emptyList())

        assertEquals(listOf("Nuno Henrique Mesquita"), parentService.searchParents("nuno mesquita", false).map { it.name })
        assertEquals(listOf("Nuno Henrique Mesquita"), parentService.searchParents("mesquíta NUNO", false).map { it.name })
    }

    @Test
    fun `Should return empty search results for short query`() {
        val result = parentService.searchParents("x", false)

        assertEquals(0, result.size)
    }

    @Test
    fun `Should return empty search results for blank query`() {
        val result = parentService.searchParents("  ", false)

        assertEquals(0, result.size)
    }

    // --- findOrCreateForVerifiedSubmission (public forms, email verified by OTP) ---

    @Test
    fun `verified submission never overwrites an existing parent's data`() {
        val existing = Parent(
            name = "Ana Original",
            email = "ana@example.com",
            phone = null,
            nif = "123456789",
            relation = ParentRelation.MAE,
            whatsAppConsent = true,
        )
        whenever(parentRepository.findByEmail("ana@example.com")).thenReturn(Optional.of(existing))
        whenever(parentRepository.save(any<Parent>())).thenAnswer { it.arguments[0] }

        val result = parentService.findOrCreateForVerifiedSubmission(
            verifiedEmail = " Ana@Example.com ",
            name = "Someone Else",
            phone = "912345678",
            nif = "987654321",
            cc = null,
            ccValidity = null,
            relation = ParentRelation.PAI,
            whatsAppConsent = false,
        )

        assertEquals("Ana Original", result.name)
        assertEquals("123456789", result.nif)
        assertEquals(ParentRelation.MAE, result.relation)
        assertEquals(true, result.whatsAppConsent)
        // Blank fields may be filled in; filled ones stay for admins to change.
        assertEquals("912345678", result.phone)
    }

    @Test
    fun `verified submission restores an archived parent without overwriting it`() {
        val archived = Parent(name = "Ana Original", email = "ana@example.com", relation = ParentRelation.MAE)
        archived.deletedAt = Instant.now()
        whenever(parentRepository.findByEmail("ana@example.com")).thenReturn(Optional.empty())
        whenever(parentRepository.findByEmailIncludingDeleted("ana@example.com")).thenReturn(Optional.of(archived))
        whenever(parentRepository.save(any<Parent>())).thenAnswer { it.arguments[0] }

        val result = parentService.findOrCreateForVerifiedSubmission(
            verifiedEmail = "ana@example.com",
            name = "Someone Else",
            phone = null,
            nif = null,
            cc = null,
            ccValidity = null,
            relation = ParentRelation.PAI,
            whatsAppConsent = false,
        )

        assertEquals(null, result.deletedAt)
        assertEquals("Ana Original", result.name)
    }
}
