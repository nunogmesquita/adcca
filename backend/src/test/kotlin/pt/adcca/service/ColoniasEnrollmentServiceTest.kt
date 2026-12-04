package pt.adcca.service

import java.math.BigDecimal
import java.time.Clock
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
import pt.adcca.TestClock
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
import pt.adcca.model.ColoniasEdition
import pt.adcca.model.ColoniasEnrollment
import pt.adcca.model.ColoniasEnrollmentStatus
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.ColoniasEditionRepository
import pt.adcca.repository.ColoniasEnrollmentRepository
import pt.adcca.repository.InvoiceLineItemRepository
import pt.adcca.repository.ParentRepository

@ExtendWith(MockitoExtension::class)
class ColoniasEnrollmentServiceTest {

    @Mock
    private lateinit var eventPublisher: ApplicationEventPublisher

    @Mock
    private lateinit var invoiceLineItemRepository: InvoiceLineItemRepository

    @Mock
    private lateinit var invoiceAdjustmentService: InvoiceAdjustmentService

    @Spy
    private var clock: Clock = TestClock()

    @InjectMocks
    private lateinit var service: ColoniasEnrollmentService

    @Mock
    private lateinit var editionRepository: ColoniasEditionRepository

    @Mock
    private lateinit var enrollmentRepository: ColoniasEnrollmentRepository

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

    @Mock
    private lateinit var refundRepository: pt.adcca.repository.CampRefundRepository

    private fun createEdition(open: Boolean = true, maxCapacity: Int = 45): ColoniasEdition {
        val edition = ColoniasEdition(
            name = "Colónias 2026",
            startDate = LocalDate.of(2026, 7, 20),
            endDate = LocalDate.of(2026, 7, 24),
            season = "2026/2027",
            price = BigDecimal("130.00"),
            maxCapacity = maxCapacity,
            isOpen = open,
        )
        edition.id = UUID.randomUUID()
        edition.createdAt = Instant.now()
        edition.updatedAt = Instant.now()
        return edition
    }

    private fun createParent(): Parent {
        val parent = Parent(name = "Maria", email = "maria@test.com", relation = ParentRelation.MAE)
        parent.id = UUID.randomUUID()
        parent.createdAt = Instant.now()
        parent.updatedAt = Instant.now()
        return parent
    }

    private fun publicEnroll(edition: ColoniasEdition, parent: Parent, schoolYear: String?) = service.enroll(
        editionId = edition.id!!,
        parentId = parent.id!!,
        athleteId = null,
        childName = "João",
        childBirthDate = LocalDate.of(2016, 3, 15),
        schoolYear = schoolYear,
        observations = null,
        fromPublicForm = true,
    )

    @Test
    fun `the public form can't book an edition that has started`() {
        val edition = createEdition() // started in July 2026
        whenever(editionRepository.findByIdForUpdate(edition.id!!)).thenReturn(edition)

        val error = assertThrows(BadRequestException::class.java) { publicEnroll(edition, createParent(), "ANO_4") }

        assertEquals(pt.adcca.error.Messages.COLONIAS_EDITION_STARTED, error.message)
    }

    @Test
    fun `the public form books only the 3rd and 4th year`() {
        val edition = createEdition().apply {
            startDate = TestClock.TODAY.plusMonths(6)
            endDate = startDate.plusDays(4)
        }
        whenever(editionRepository.findByIdForUpdate(edition.id!!)).thenReturn(edition)

        listOf("ANO_5", null).forEach { year ->
            val error = assertThrows(BadRequestException::class.java) { publicEnroll(edition, createParent(), year) }
            assertEquals(pt.adcca.error.Messages.COLONIAS_SCHOOL_YEAR, error.message)
        }
    }

    @Test
    fun `an athlete's place goes to the athlete's EE, and the same athlete can't be booked twice by another`() {
        val edition = createEdition()
        val owner = createParent()
        val other = createParent()
        val athlete = pt.adcca.model.Athlete(
            name = "Rui", birthDate = LocalDate.of(2016, 3, 15), gender = pt.adcca.model.enums.Gender.M, parent = owner,
        ).apply { id = UUID.randomUUID() }
        whenever(editionRepository.findByIdForUpdate(edition.id!!)).thenReturn(edition)
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.save(any<ColoniasEnrollment>())).thenAnswer {
            (it.arguments[0] as ColoniasEnrollment).also { e -> if (e.id == null) e.id = UUID.randomUUID() }
        }

        val place = service.enroll(edition.id!!, other.id!!, athlete.id, "Rui", athlete.birthDate, "ANO_4", null)
        assertEquals(owner, place.parent)

        whenever(enrollmentRepository.findByEditionId(edition.id!!)).thenReturn(listOf(place))
        assertThrows(pt.adcca.error.ConflictException::class.java) {
            service.enroll(edition.id!!, other.id!!, athlete.id, "Rui", athlete.birthDate, "ANO_4", null)
        }
    }

    @Test
    fun `enroll creates enrollment with edition price`() {
        val edition = createEdition()
        val parent = createParent()

        whenever(editionRepository.findByIdForUpdate(edition.id!!)).thenReturn(edition)
        whenever(
            enrollmentRepository.countByEditionIdAndWaitlistedFalseAndStatusNot(
                edition.id!!,
                ColoniasEnrollmentStatus.CANCELLED,
            ),
        ).thenReturn(10L, 11L)
        whenever(parentRepository.findById(parent.id!!)).thenReturn(Optional.of(parent))
        whenever(enrollmentRepository.save(any<ColoniasEnrollment>())).thenAnswer {
            (it.arguments[0] as ColoniasEnrollment).also { e -> if (e.id == null) e.id = UUID.randomUUID() }
        }

        val result = service.enroll(
            editionId = edition.id!!,
            parentId = parent.id!!,
            athleteId = null,
            childName = "João",
            childBirthDate = LocalDate.of(2016, 3, 15),
            schoolYear = "ANO_4",
            observations = null,
        )

        assertEquals(BigDecimal("130.00"), result.amount)
        assertEquals("2026-07", result.billingMonth)
        assertEquals("João", result.childName)
        assertEquals("ANO_4", result.schoolYear)
    }

    @Test
    fun `enroll throws when edition closed`() {
        val edition = createEdition(open = false)
        whenever(editionRepository.findByIdForUpdate(edition.id!!)).thenReturn(edition)

        assertThrows(BadRequestException::class.java) {
            service.enroll(
                editionId = edition.id!!,
                parentId = UUID.randomUUID(),
                athleteId = null,
                childName = "Test",
                childBirthDate = LocalDate.of(2016, 1, 1),
                schoolYear = null,
                observations = null,
            )
        }
    }

    @Test
    fun `enroll throws when capacity reached`() {
        val edition = createEdition(maxCapacity = 5)
        whenever(editionRepository.findByIdForUpdate(edition.id!!)).thenReturn(edition)
        whenever(
            enrollmentRepository.countByEditionIdAndWaitlistedFalseAndStatusNot(
                edition.id!!,
                ColoniasEnrollmentStatus.CANCELLED,
            ),
        ).thenReturn(5L)
        assertThrows(BadRequestException::class.java) {
            service.enroll(
                editionId = edition.id!!,
                parentId = UUID.randomUUID(),
                athleteId = null,
                childName = "Test",
                childBirthDate = LocalDate.of(2016, 1, 1),
                schoolYear = null,
                observations = null,
            )
        }

        // The refusal rolls the transaction back, so no close is attempted here.
        verify(editionRepository, never()).save(any<ColoniasEdition>())
    }

    @Test
    fun `enroll auto-closes when capacity reached after save`() {
        val edition = createEdition(maxCapacity = 2)
        val parent = createParent()

        whenever(editionRepository.findByIdForUpdate(edition.id!!)).thenReturn(edition)
        whenever(
            enrollmentRepository.countByEditionIdAndWaitlistedFalseAndStatusNot(
                edition.id!!,
                ColoniasEnrollmentStatus.CANCELLED,
            ),
        ).thenReturn(1L, 2L)
        whenever(parentRepository.findById(parent.id!!)).thenReturn(Optional.of(parent))
        whenever(enrollmentRepository.save(any<ColoniasEnrollment>())).thenAnswer {
            (it.arguments[0] as ColoniasEnrollment).also { e -> if (e.id == null) e.id = UUID.randomUUID() }
        }
        whenever(editionRepository.save(any<ColoniasEdition>())).thenAnswer { it.arguments[0] }

        service.enroll(
            editionId = edition.id!!,
            parentId = parent.id!!,
            athleteId = null,
            childName = "Last",
            childBirthDate = LocalDate.of(2016, 5, 5),
            schoolYear = "ANO_3",
            observations = null,
        )

        assertFalse(edition.isOpen)
        verify(editionRepository).save(edition)
    }

    @Test
    fun `enroll waitlists when full and waitlist enabled, sends no confirmation`() {
        val edition = createEdition(maxCapacity = 5)
        edition.waitlistEnabled = true
        val parent = createParent()

        whenever(editionRepository.findByIdForUpdate(edition.id!!)).thenReturn(edition)
        whenever(
            enrollmentRepository.countByEditionIdAndWaitlistedFalseAndStatusNot(
                edition.id!!,
                ColoniasEnrollmentStatus.CANCELLED,
            ),
        ).thenReturn(5L)
        whenever(parentRepository.findById(parent.id!!)).thenReturn(Optional.of(parent))
        whenever(enrollmentRepository.save(any<ColoniasEnrollment>())).thenAnswer {
            (it.arguments[0] as ColoniasEnrollment).also { e -> if (e.id == null) e.id = UUID.randomUUID() }
        }

        val result = service.enroll(
            editionId = edition.id!!,
            parentId = parent.id!!,
            athleteId = null,
            childName = "Waitlisted Kid",
            childBirthDate = LocalDate.of(2016, 1, 1),
            schoolYear = null,
            observations = null,
        )

        assertTrue(result.waitlisted)
        // Edition stays open, and the family is told the place is waiting, not confirmed
        assertTrue(edition.isOpen)
        verify(emailService).sendColoniasPlace(
            any(), any(), org.mockito.kotlin.eq(pt.adcca.service.ColoniasChange.WAITLISTED),
            any(), any(), any(), any(), any(), any(), org.mockito.kotlin.anyOrNull(),
        )
    }

    @Test
    fun `cancelEnrollment promotes from waitlist when a confirmed spot is freed`() {
        val enrollment = createTestEnrollment() // waitlisted = false by default
        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(enrollmentRepository.save(any<ColoniasEnrollment>())).thenAnswer {
            (it.arguments[0] as ColoniasEnrollment).also { e -> if (e.id == null) e.id = UUID.randomUUID() }
        }

        service.cancelEnrollment(enrollment.id!!)

        verify(waitlistPromotionService).promoteForColoniasEdition(enrollment.edition.id!!)
    }

    @Test
    fun `deleting a confirmed enrollment promotes from the waitlist`() {
        val enrollment = createTestEnrollment() // waitlisted = false by default
        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))

        service.deleteEnrollment(enrollment.id!!)

        verify(waitlistPromotionService).promoteForColoniasEdition(enrollment.edition.id!!)
    }

    @Test
    fun `deleting a waitlisted enrollment frees no spot`() {
        val enrollment = createTestEnrollment().also { it.waitlisted = true }
        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))

        service.deleteEnrollment(enrollment.id!!)

        verify(waitlistPromotionService, never()).promoteForColoniasEdition(any())
    }

        // --- findById ---

    @Test
    fun `findById returns enrollment`() {
        val enrollment = createTestEnrollment()
        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))

        val result = service.findById(enrollment.id!!)
        assertEquals(enrollment.childName, result.childName)
    }

    @Test
    fun `findById throws NotFoundException for unknown id`() {
        val id = UUID.randomUUID()
        whenever(enrollmentRepository.findById(id)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.findById(id)
        }
    }

    // --- updateEnrollment ---

    @Test
    fun `updateEnrollment updates all fields`() {
        val enrollment = createTestEnrollment()
        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(enrollmentRepository.save(any<ColoniasEnrollment>())).thenAnswer {
            (it.arguments[0] as ColoniasEnrollment).also { e -> if (e.id == null) e.id = UUID.randomUUID() }
        }

        val result = service.updateEnrollment(
            enrollmentId = enrollment.id!!,
            childName = "Novo Nome",
            childBirthDate = LocalDate.of(2018, 1, 1),
            schoolYear = "ANO_2",
            observations = "Nova obs",
        )

        assertEquals("Novo Nome", result.childName)
        assertEquals(LocalDate.of(2018, 1, 1), result.childBirthDate)
        assertEquals("ANO_2", result.schoolYear)
        assertEquals("Nova obs", result.observations)
    }

    @Test
    fun `updateEnrollment trims and nullifies blank schoolYear`() {
        val enrollment = createTestEnrollment()
        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(enrollmentRepository.save(any<ColoniasEnrollment>())).thenAnswer {
            (it.arguments[0] as ColoniasEnrollment).also { e -> if (e.id == null) e.id = UUID.randomUUID() }
        }

        val result = service.updateEnrollment(
            enrollmentId = enrollment.id!!,
            childName = "  Test Name  ",
            childBirthDate = LocalDate.of(2017, 6, 1),
            schoolYear = "   ",
            observations = "  ",
        )

        assertEquals("Test Name", result.childName)
        assertEquals(null, result.schoolYear)
        assertEquals(null, result.observations)
    }

    // --- cancelEnrollment ---

    @Test
    fun `cancelEnrollment sets status to CANCELLED`() {
        val enrollment = createTestEnrollment()
        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(enrollmentRepository.save(any<ColoniasEnrollment>())).thenAnswer {
            (it.arguments[0] as ColoniasEnrollment).also { e -> if (e.id == null) e.id = UUID.randomUUID() }
        }

        val result = service.cancelEnrollment(enrollment.id!!)

        assertEquals(ColoniasEnrollmentStatus.CANCELLED, result.status)
        verify(enrollmentRepository).save(enrollment)
    }

    @Test
    fun `cancelEnrollment throws when already cancelled`() {
        val enrollment = createTestEnrollment().apply { status = ColoniasEnrollmentStatus.CANCELLED }
        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))

        assertThrows(BadRequestException::class.java) {
            service.cancelEnrollment(enrollment.id!!)
        }
        verify(waitlistPromotionService, never()).promoteForColoniasEdition(any())
    }

    // --- deleteEnrollment ---

    @Test
    fun `deleteEnrollment removes enrollment`() {
        val enrollment = createTestEnrollment()
        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))

        service.deleteEnrollment(enrollment.id!!)

        verify(enrollmentRepository).delete(enrollment)
    }

    @Test
    fun `deleteEnrollment settles its billed lines first and is refused if one is paid`() {
        val enrollment = createTestEnrollment()
        val line = org.mockito.Mockito.mock(pt.adcca.model.InvoiceLineItem::class.java)
        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(invoiceLineItemRepository.findByColoniasEnrollmentId(enrollment.id!!)).thenReturn(listOf(line))
        whenever(invoiceAdjustmentService.removeChargesBeforeDeletion(listOf(line)))
            .thenThrow(pt.adcca.error.ConflictException(pt.adcca.error.Messages.ENROLLMENT_PAID_CANCEL_FIRST))

        assertThrows(pt.adcca.error.ConflictException::class.java) { service.deleteEnrollment(enrollment.id!!) }

        verify(enrollmentRepository, never()).delete(any<ColoniasEnrollment>())
    }

    @Test
    fun `deleteEnrollment throws NotFoundException for unknown id`() {
        val id = UUID.randomUUID()
        whenever(enrollmentRepository.findById(id)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.deleteEnrollment(id)
        }
    }

    // --- Helper ---

    private fun billedLine(enrollment: ColoniasEnrollment, status: pt.adcca.model.InvoiceStatus) =
        pt.adcca.model.InvoiceLineItem(
            invoice = pt.adcca.model.Invoice(
                parent = enrollment.parent, referenceMonth = "2026-07", grossAmount = BigDecimal("130.00"),
                netAmount = BigDecimal("130.00"), status = status,
            ),
            coloniasEnrollment = enrollment,
            description = "Colónias",
            amount = BigDecimal("130.00"),
            type = pt.adcca.model.LineItemType.COLONIAS,
        )

    @Test
    fun `cancelling an unpaid place takes it off its invoice, and nothing is owed back`() {
        val enrollment = createTestEnrollment()
        val line = billedLine(enrollment, pt.adcca.model.InvoiceStatus.SENT)
        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(enrollmentRepository.save(any<ColoniasEnrollment>())).thenAnswer { it.arguments[0] }
        whenever(invoiceLineItemRepository.findByColoniasEnrollmentId(enrollment.id!!)).thenReturn(listOf(line))

        service.cancelEnrollment(enrollment.id!!)

        verify(invoiceAdjustmentService).removeChargesBeforeDeletion(listOf(line), notifyCancelled = false)
        verify(refundRepository, never()).save(any<pt.adcca.model.CampRefund>())
    }

    @Test
    fun `cancelling a paid place records the money owed back by hand`() {
        val enrollment = createTestEnrollment()
        val line = billedLine(enrollment, pt.adcca.model.InvoiceStatus.PAID)
        whenever(enrollmentRepository.findById(enrollment.id!!)).thenReturn(Optional.of(enrollment))
        whenever(enrollmentRepository.save(any<ColoniasEnrollment>())).thenAnswer { it.arguments[0] }
        whenever(invoiceLineItemRepository.findByColoniasEnrollmentId(enrollment.id!!)).thenReturn(listOf(line))

        service.cancelEnrollment(enrollment.id!!)

        verify(invoiceAdjustmentService).removeChargesBeforeDeletion(emptyList(), notifyCancelled = false)
        val refund = org.mockito.kotlin.argumentCaptor<pt.adcca.model.CampRefund>()
            .also { verify(refundRepository).save(it.capture()) }.firstValue
        assertEquals(0, BigDecimal("130.00").compareTo(refund.amount))
        assertEquals(enrollment, refund.coloniasEnrollment)
    }

    private fun createTestEnrollment(): ColoniasEnrollment {
        val edition = createEdition()
        val parent = createParent()
        val enrollment = ColoniasEnrollment(
            edition = edition,
            parent = parent,
            childName = "João",
            childBirthDate = LocalDate.of(2016, 3, 15),
            schoolYear = "ANO_4",
            amount = BigDecimal("130.00"),
            billingMonth = "2026-07",
            status = ColoniasEnrollmentStatus.PENDING,
            observations = "Test obs",
        )
        enrollment.id = UUID.randomUUID()
        enrollment.createdAt = Instant.now()
        enrollment.updatedAt = Instant.now()
        return enrollment
    }
}
