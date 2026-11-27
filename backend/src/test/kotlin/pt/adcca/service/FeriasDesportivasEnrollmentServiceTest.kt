package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.Spy
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import org.springframework.context.ApplicationEventPublisher
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
import pt.adcca.model.FeriasDesportivasEdition
import pt.adcca.model.FeriasDesportivasEnrollment
import pt.adcca.model.FeriasDesportivasEnrollmentStatus
import pt.adcca.model.FeriasDesportivasType
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.FeriasDesportivasEditionRepository
import pt.adcca.repository.FeriasDesportivasEnrollmentRepository
import pt.adcca.repository.InvoiceLineItemRepository
import pt.adcca.repository.ParentRepository

@ExtendWith(MockitoExtension::class)
class FeriasDesportivasEnrollmentServiceTest {

    @Mock
    private lateinit var eventPublisher: ApplicationEventPublisher

    @Mock
    private lateinit var invoiceLineItemRepository: InvoiceLineItemRepository

    @Mock
    private lateinit var invoiceAdjustmentService: InvoiceAdjustmentService

    @InjectMocks
    private lateinit var service: FeriasDesportivasEnrollmentService

    @Mock
    private lateinit var enrollmentRepository: FeriasDesportivasEnrollmentRepository

    @Mock
    private lateinit var editionRepository: FeriasDesportivasEditionRepository

    @Mock
    private lateinit var parentRepository: ParentRepository

    @Mock
    private lateinit var athleteRepository: AthleteRepository

    @Mock
    private lateinit var emailService: EmailService

    @Spy
    private var capacityHelper: CapacityHelper = CapacityHelper()

    @Mock
    private lateinit var waitlistPromotionService: WaitlistPromotionService

    private fun createParent(): Parent {
        val parent = Parent(name = "Maria", email = "maria@test.com", relation = ParentRelation.MAE)
        parent.id = UUID.randomUUID()
        parent.createdAt = Instant.now()
        parent.updatedAt = Instant.now()
        return parent
    }

    private fun createEdition(open: Boolean = true, maxCapacity: Int? = null): FeriasDesportivasEdition {
        val edition = FeriasDesportivasEdition(
            name = "Férias Verão 2026",
            type = FeriasDesportivasType.SUMMER,
            startDate = LocalDate.of(2026, 7, 1),
            endDate = LocalDate.of(2026, 7, 15),
            season = "2025/2026",
            isOpen = open,
            maxCapacity = maxCapacity,
            pricePerDayAthlete = BigDecimal("25.00"),
            pricePerDayNonAthlete = BigDecimal("30.00"),
            pricePerWeekAthlete = BigDecimal("90.00"),
            pricePerWeekNonAthlete = BigDecimal("110.00"),
        )
        edition.id = UUID.randomUUID()
        edition.createdAt = Instant.now()
        edition.updatedAt = Instant.now()

        return edition
    }

    @Test
    fun `enroll calculates total for ADCCA athlete`() {
        val parent = createParent()
        val edition = createEdition()

        whenever(editionRepository.findById(edition.id!!)).thenReturn(Optional.of(edition))
        whenever(parentRepository.findById(parent.id!!)).thenReturn(Optional.of(parent))
        whenever(enrollmentRepository.save(any<FeriasDesportivasEnrollment>())).thenAnswer {
            (it.arguments[0] as FeriasDesportivasEnrollment).also { e -> if (e.id == null) e.id = UUID.randomUUID() }
        }

        val result = service.enrollWithDays(
            editionId = edition.id!!,
            parentId = parent.id!!,
            athleteId = null,
            childName = "João",
            childBirthDate = LocalDate.of(2015, 3, 10),
            isAdccaAthlete = true,
            selectedDays = (6..8).map { LocalDate.of(2026, 7, it) },
            observations = null,
        )

        // 25 * 3 = 75
        assertEquals(0, BigDecimal("75.00").compareTo(result.totalAmount))
        assertEquals("2026-07", result.billingMonth)
    }

    @Test
    fun `enroll calculates total for non-athlete`() {
        val parent = createParent()
        val edition = createEdition()

        whenever(editionRepository.findById(edition.id!!)).thenReturn(Optional.of(edition))
        whenever(parentRepository.findById(parent.id!!)).thenReturn(Optional.of(parent))
        whenever(enrollmentRepository.save(any<FeriasDesportivasEnrollment>())).thenAnswer {
            (it.arguments[0] as FeriasDesportivasEnrollment).also { e -> if (e.id == null) e.id = UUID.randomUUID() }
        }

        val result = service.enrollWithDays(
            editionId = edition.id!!,
            parentId = parent.id!!,
            athleteId = null,
            childName = "Ana",
            childBirthDate = LocalDate.of(2014, 8, 20),
            isAdccaAthlete = false,
            selectedDays = (6..10).plus(13..15).map { LocalDate.of(2026, 7, it) },
            observations = null,
        )

        // The 6-10 July week costs the week price (110). 13-15 July are all the edition's days that week, but
        // the week price would be dearer than 3 x 30 = 90, so they are charged by the day.
        assertEquals(0, BigDecimal("200.00").compareTo(result.totalAmount))
    }

    @Test
    fun `a full week costs the sum of its days when the edition has no week price`() {
        val edition = createEdition()
        edition.pricePerWeekAthlete = null
        edition.pricePerWeekNonAthlete = null

        val pricing = service.calculateDayBasedPricing(
            edition,
            (6..10).map { LocalDate.of(2026, 7, it) },
            isAdccaAthlete = true,
        )

        // 5 x 25, charged as individual days rather than a week.
        assertEquals(0, BigDecimal("125.00").compareTo(pricing.total))
        assertEquals(0, pricing.fullWeeks)
        assertEquals(5, pricing.individualDays)
    }

    @Test
    fun `selecting every day of the edition costs the fixed edition price`() {
        val edition = createEdition()
        edition.pricePerEditionAthlete = BigDecimal("150.00")
        val everyWeekday = (1..15).map { LocalDate.of(2026, 7, it) }
            .filter { it.dayOfWeek.value <= 5 }

        val all = service.calculateDayBasedPricing(edition, everyWeekday, isAdccaAthlete = true)
        assertEquals(0, BigDecimal("150.00").compareTo(all.total))
        assertTrue(all.fullEdition)
        assertEquals(listOf("edition"), all.tiers.map { it.tierId })

        // One day short: the normal day and week prices apply.
        val almost = service.calculateDayBasedPricing(edition, everyWeekday.dropLast(1), isAdccaAthlete = true)
        assertFalse(almost.fullEdition)

        // The non-athlete rate has no edition price set, so it is priced day by day.
        val nonAthlete = service.calculateDayBasedPricing(edition, everyWeekday, isAdccaAthlete = false)
        assertFalse(nonAthlete.fullEdition)
    }

    @Test
    fun `enroll throws when edition closed`() {
        val edition = createEdition(open = false)
        whenever(editionRepository.findById(edition.id!!)).thenReturn(Optional.of(edition))

        assertThrows(BadRequestException::class.java) {
            service.enrollWithDays(
                editionId = edition.id!!,
                parentId = UUID.randomUUID(),
                athleteId = null,
                childName = "Test",
                childBirthDate = LocalDate.of(2015, 1, 1),
                isAdccaAthlete = false,
                selectedDays = listOf(LocalDate.of(2026, 7, 6)),
                observations = null,
            )
        }
    }

    @Test
    fun `enroll throws when capacity reached`() {
        val edition = createEdition(maxCapacity = 5)
        whenever(editionRepository.findById(edition.id!!)).thenReturn(Optional.of(edition))
        whenever(
            enrollmentRepository.countByEditionIdAndWaitlistedFalseAndStatusNot(
                edition.id!!,
                FeriasDesportivasEnrollmentStatus.CANCELLED,
            ),
        ).thenReturn(5L)
        assertThrows(BadRequestException::class.java) {
            service.enrollWithDays(
                editionId = edition.id!!,
                parentId = UUID.randomUUID(),
                athleteId = null,
                childName = "Test",
                childBirthDate = LocalDate.of(2015, 1, 1),
                isAdccaAthlete = false,
                selectedDays = listOf(LocalDate.of(2026, 7, 6)),
                observations = null,
            )
        }

        // The refusal rolls the transaction back, so no close is attempted here.
        verify(editionRepository, never()).save(any<FeriasDesportivasEdition>())
    }

    @Test
    fun `enroll throws when no days selected`() {
        val parent = createParent()
        val edition = createEdition()

        whenever(editionRepository.findById(edition.id!!)).thenReturn(Optional.of(edition))
        whenever(parentRepository.findById(parent.id!!)).thenReturn(Optional.of(parent))

        assertThrows(BadRequestException::class.java) {
            service.enrollWithDays(
                editionId = edition.id!!,
                parentId = parent.id!!,
                athleteId = null,
                childName = "Test",
                childBirthDate = LocalDate.of(2015, 1, 1),
                isAdccaAthlete = false,
                selectedDays = emptyList(),
                observations = null,
            )
        }
    }

    @Test
    fun `enroll throws when edition not found`() {
        val id = UUID.randomUUID()
        whenever(editionRepository.findById(id)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.enrollWithDays(
                editionId = id,
                parentId = UUID.randomUUID(),
                athleteId = null,
                childName = "Test",
                childBirthDate = LocalDate.of(2015, 1, 1),
                isAdccaAthlete = false,
                selectedDays = listOf(LocalDate.of(2026, 7, 6)),
                observations = null,
            )
        }
    }

    @Test
    fun `enroll auto-closes edition when capacity reached after save`() {
        val parent = createParent()
        val edition = createEdition(maxCapacity = 2)

        whenever(editionRepository.findById(edition.id!!)).thenReturn(Optional.of(edition))
        whenever(parentRepository.findById(parent.id!!)).thenReturn(Optional.of(parent))
        whenever(
            enrollmentRepository.countByEditionIdAndWaitlistedFalseAndStatusNot(
                edition.id!!,
                FeriasDesportivasEnrollmentStatus.CANCELLED,
            ),
        ).thenReturn(1L, 2L)
        whenever(enrollmentRepository.save(any<FeriasDesportivasEnrollment>())).thenAnswer {
            (it.arguments[0] as FeriasDesportivasEnrollment).also { e -> if (e.id == null) e.id = UUID.randomUUID() }
        }
        whenever(editionRepository.save(any<FeriasDesportivasEdition>())).thenAnswer { it.arguments[0] }

        service.enrollWithDays(
            editionId = edition.id!!,
            parentId = parent.id!!,
            athleteId = null,
            childName = "Last",
            childBirthDate = LocalDate.of(2015, 1, 1),
            isAdccaAthlete = true,
            selectedDays = listOf(LocalDate.of(2026, 7, 6)),
            observations = null,
        )

        assertFalse(edition.isOpen)
        verify(editionRepository).save(edition)
    }

    @Test
    fun `enroll waitlists when full and waitlist enabled, sends no confirmation`() {
        val parent = createParent()
        val edition = createEdition(maxCapacity = 5)
        edition.waitlistEnabled = true

        whenever(editionRepository.findById(edition.id!!)).thenReturn(Optional.of(edition))
        whenever(
            enrollmentRepository.countByEditionIdAndWaitlistedFalseAndStatusNot(
                edition.id!!,
                FeriasDesportivasEnrollmentStatus.CANCELLED,
            ),
        ).thenReturn(5L)
        whenever(parentRepository.findById(parent.id!!)).thenReturn(Optional.of(parent))
        whenever(enrollmentRepository.save(any<FeriasDesportivasEnrollment>())).thenAnswer {
            (it.arguments[0] as FeriasDesportivasEnrollment).also { e -> if (e.id == null) e.id = UUID.randomUUID() }
        }

        val result = service.enrollWithDays(
            editionId = edition.id!!,
            parentId = parent.id!!,
            athleteId = null,
            childName = "Waitlisted",
            childBirthDate = LocalDate.of(2015, 1, 1),
            isAdccaAthlete = true,
            selectedDays = listOf(LocalDate.of(2026, 7, 6)),
            observations = null,
        )

        assertTrue(result.waitlisted)
        assertTrue(edition.isOpen)
        verify(emailService, never())
            .sendFeriasConfirmation(any(), any(), any(), any(), any())
    }

    @Test
    fun `deleting a confirmed enrollment promotes from the waitlist`() {
        val edition = createEdition()
        val enrollment = FeriasDesportivasEnrollment(
            edition = edition,
            parent = createParent(),
            childName = "João",
            childBirthDate = LocalDate.of(2015, 3, 10),
            isAdccaAthlete = true,
            selectedTiers = emptyList(),
            totalAmount = BigDecimal("75.00"),
            billingMonth = "2026-07",
            status = FeriasDesportivasEnrollmentStatus.PENDING,
            waitlisted = false,
        ).also { it.id = UUID.randomUUID() }
        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))

        service.deleteEnrollment(enrollment.id!!)

        verify(waitlistPromotionService).promoteForFeriasEdition(edition.id!!)
    }

    @Test
    fun `cancelEnrollment promotes from waitlist when a confirmed spot is freed`() {
        val parent = createParent()
        val edition = createEdition()
        val enrollment = FeriasDesportivasEnrollment(
            edition = edition,
            parent = parent,
            childName = "João",
            childBirthDate = LocalDate.of(2015, 3, 10),
            isAdccaAthlete = true,
            selectedTiers = emptyList(),
            totalAmount = BigDecimal("75.00"),
            billingMonth = "2026-07",
            status = FeriasDesportivasEnrollmentStatus.PENDING,
            waitlisted = false,
        ).also { it.id = UUID.randomUUID() }

        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(enrollmentRepository.save(any<FeriasDesportivasEnrollment>())).thenAnswer {
            (it.arguments[0] as FeriasDesportivasEnrollment).also { e -> if (e.id == null) e.id = UUID.randomUUID() }
        }

        service.cancelEnrollment(enrollment.id!!)

        verify(waitlistPromotionService).promoteForFeriasEdition(edition.id!!)
    }

    @Test
    fun `findById returns enrollment when found`() {
        val parent = createParent()
        val edition = createEdition()
        val enrollment = FeriasDesportivasEnrollment(
            edition = edition,
            parent = parent,
            childName = "João",
            childBirthDate = LocalDate.of(2015, 3, 10),
            isAdccaAthlete = true,
            selectedTiers = emptyList(),
            totalAmount = BigDecimal("75.00"),
            billingMonth = "2026-07",
            status = FeriasDesportivasEnrollmentStatus.PENDING,
        )
        enrollment.id = UUID.randomUUID()

        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))

        val result = service.findById(enrollment.id!!)

        assertEquals("João", result.childName)
        assertEquals(enrollment.id, result.id)
    }

    @Test
    fun `findById throws when not found`() {
        val id = UUID.randomUUID()
        whenever(enrollmentRepository.findById(id)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.findById(id)
        }
    }

    @Test
    fun `updateEnrollment updates fields`() {
        val parent = createParent()
        val edition = createEdition()
        val enrollment = FeriasDesportivasEnrollment(
            edition = edition,
            parent = parent,
            childName = "João",
            childBirthDate = LocalDate.of(2015, 3, 10),
            isAdccaAthlete = true,
            selectedTiers = emptyList(),
            totalAmount = BigDecimal("75.00"),
            billingMonth = "2026-07",
            status = FeriasDesportivasEnrollmentStatus.PENDING,
        )
        enrollment.id = UUID.randomUUID()

        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(enrollmentRepository.save(any<FeriasDesportivasEnrollment>())).thenAnswer {
            (it.arguments[0] as FeriasDesportivasEnrollment).also { e -> if (e.id == null) e.id = UUID.randomUUID() }
        }

        val result = service.updateEnrollment(
            enrollmentId = enrollment.id!!,
            childName = "Maria",
            childBirthDate = LocalDate.of(2016, 5, 20),
            isAdccaAthlete = false,
            observations = "Updated",
        )

        assertEquals("Maria", result.childName)
        assertEquals(LocalDate.of(2016, 5, 20), result.childBirthDate)
        assertFalse(result.isAdccaAthlete)
        assertEquals("Updated", result.observations)
    }

    @Test
    fun `cancelEnrollment sets status to CANCELLED`() {
        val parent = createParent()
        val edition = createEdition()
        val enrollment = FeriasDesportivasEnrollment(
            edition = edition,
            parent = parent,
            childName = "João",
            childBirthDate = LocalDate.of(2015, 3, 10),
            isAdccaAthlete = true,
            selectedTiers = emptyList(),
            totalAmount = BigDecimal("75.00"),
            billingMonth = "2026-07",
            status = FeriasDesportivasEnrollmentStatus.PENDING,
        )
        enrollment.id = UUID.randomUUID()

        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(enrollmentRepository.save(any<FeriasDesportivasEnrollment>())).thenAnswer {
            (it.arguments[0] as FeriasDesportivasEnrollment).also { e -> if (e.id == null) e.id = UUID.randomUUID() }
        }

        val result = service.cancelEnrollment(enrollment.id!!)

        assertEquals(FeriasDesportivasEnrollmentStatus.CANCELLED, result.status)
    }

    @Test
    fun `cancelEnrollment throws when already cancelled`() {
        val parent = createParent()
        val edition = createEdition()
        val enrollment = FeriasDesportivasEnrollment(
            edition = edition,
            parent = parent,
            childName = "João",
            childBirthDate = LocalDate.of(2015, 3, 10),
            isAdccaAthlete = true,
            selectedTiers = emptyList(),
            totalAmount = BigDecimal("75.00"),
            billingMonth = "2026-07",
            status = FeriasDesportivasEnrollmentStatus.CANCELLED,
        )
        enrollment.id = UUID.randomUUID()

        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))

        assertThrows(BadRequestException::class.java) {
            service.cancelEnrollment(enrollment.id!!)
        }
    }

    @Test
    fun `deleteEnrollment is refused when a billed line is already paid`() {
        val enrollmentId = UUID.randomUUID()
        val enrollment = org.mockito.Mockito.mock(FeriasDesportivasEnrollment::class.java)
        val line = org.mockito.Mockito.mock(pt.adcca.model.InvoiceLineItem::class.java)
        whenever(enrollmentRepository.findById(enrollmentId)).thenReturn(Optional.of(enrollment))
        whenever(invoiceLineItemRepository.findByFeriasDesportivasEnrollmentId(enrollmentId)).thenReturn(listOf(line))
        whenever(invoiceAdjustmentService.removeChargesBeforeDeletion(listOf(line)))
            .thenThrow(pt.adcca.error.ConflictException(pt.adcca.error.Messages.ENROLLMENT_PAID_CANCEL_FIRST))

        assertThrows(pt.adcca.error.ConflictException::class.java) { service.deleteEnrollment(enrollmentId) }

        verify(enrollmentRepository, never()).delete(any<FeriasDesportivasEnrollment>())
    }

    @Test
    fun `deleteEnrollment throws when not found`() {
        val id = UUID.randomUUID()
        whenever(enrollmentRepository.findById(id)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.deleteEnrollment(id)
        }
    }
}
