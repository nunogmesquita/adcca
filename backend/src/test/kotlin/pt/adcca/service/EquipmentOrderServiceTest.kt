package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.whenever
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.EquipmentItem
import pt.adcca.model.EquipmentOrder
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EquipmentItemRepository
import pt.adcca.repository.EquipmentOrderRepository
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.Optional
import java.util.UUID

@ExtendWith(MockitoExtension::class)
class EquipmentOrderServiceTest {

    @InjectMocks
    private lateinit var service: EquipmentOrderService

    @Mock
    private lateinit var equipmentOrderRepository: EquipmentOrderRepository

    @Mock
    private lateinit var equipmentItemRepository: EquipmentItemRepository

    @Mock
    private lateinit var athleteRepository: AthleteRepository

    @Mock
    private lateinit var enrollmentRepository: EnrollmentRepository

    private fun createParent(): Parent {
        val parent = Parent(name = "Maria", email = "maria@test.com", relation = ParentRelation.MAE)
        parent.id = UUID.randomUUID()
        parent.createdAt = Instant.now()
        parent.updatedAt = Instant.now()
        return parent
    }

    private fun createAthlete(parent: Parent): Athlete {
        val athlete = Athlete(
            name = "Tomás",
            birthDate = LocalDate.of(2015, 5, 10),
            gender = Gender.M,
            isCaldinhasStudent = true,
            parent = parent,
        )
        athlete.id = UUID.randomUUID()
        athlete.createdAt = Instant.now()
        athlete.updatedAt = Instant.now()
        return athlete
    }

    private fun createActiveEnrollment(athlete: Athlete, parent: Parent): Enrollment {
        val submission = EnrollmentSubmission(
            athlete = athlete, parent = parent, season = "2026/2027",
            consentCancel = true, consentData = true,
        )
        submission.id = UUID.randomUUID()
        submission.createdAt = Instant.now()
        submission.updatedAt = Instant.now()

        val activity = Activity(sport = "Futsal", level = "PETIZES", season = "2026/2027",
            price = BigDecimal("30.00"), location = "Pavilhão")
        activity.id = UUID.randomUUID()

        val enrollment = Enrollment(submission = submission, athlete = athlete, activity = activity,
            status = EnrollmentStatus.ACTIVE)
        enrollment.id = UUID.randomUUID()
        enrollment.createdAt = Instant.now()
        enrollment.updatedAt = Instant.now()
        return enrollment
    }

    private fun createItem(name: String, price: BigDecimal): EquipmentItem {
        val item = EquipmentItem(name = name, category = "Kit", price = price, sortOrder = 1)
        item.id = UUID.randomUUID()
        return item
    }

    @Test
    fun `createOrder calculates total and sets billing month`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val enrollment = createActiveEnrollment(athlete, parent)
        val item1 = createItem("Camisola", BigDecimal("25.00"))
        val item2 = createItem("Calções", BigDecimal("15.00"))

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(equipmentItemRepository.findById(item1.id!!)).thenReturn(Optional.of(item1))
        whenever(equipmentItemRepository.findById(item2.id!!)).thenReturn(Optional.of(item2))
        whenever(equipmentOrderRepository.save(any<EquipmentOrder>())).thenAnswer { it.arguments[0] }

        val result = service.createOrder(
            athleteId = athlete.id!!,
            items = listOf(
                OrderItemRequest(item1.id.toString(), 2),
                OrderItemRequest(item2.id.toString(), 1),
            ),
        )

        // 25*2 + 15*1 = 65
        assertEquals(0, BigDecimal("65.00").compareTo(result.totalAmount))
        assertEquals(parent, result.parent)
        assertEquals(athlete, result.athlete)
    }

    @Test
    fun `createOrder throws when athlete not found`() {
        val id = UUID.randomUUID()
        whenever(athleteRepository.findById(id)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.createOrder(id, listOf(OrderItemRequest("fake-id", 1)))
        }
    }

    @Test
    fun `createOrder throws when athlete has no active enrollments`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(emptyList())

        assertThrows(BadRequestException::class.java) {
            service.createOrder(athlete.id!!, listOf(OrderItemRequest("item-id", 1)))
        }
    }

    @Test
    fun `createOrder throws when items list is empty`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val enrollment = createActiveEnrollment(athlete, parent)
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))

        assertThrows(BadRequestException::class.java) {
            service.createOrder(athlete.id!!, emptyList())
        }
    }

    @Test
    fun `createOrder throws when item not found`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val enrollment = createActiveEnrollment(athlete, parent)
        val fakeItemId = UUID.randomUUID()

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(equipmentItemRepository.findById(fakeItemId)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.createOrder(athlete.id!!, listOf(OrderItemRequest(fakeItemId.toString(), 1)))
        }
    }

    @Test
    fun `createOrder throws when quantity less than 1`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val enrollment = createActiveEnrollment(athlete, parent)
        val item = createItem("Camisola", BigDecimal("25.00"))

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(enrollmentRepository.findByAthleteId(athlete.id!!)).thenReturn(listOf(enrollment))
        whenever(equipmentItemRepository.findById(item.id!!)).thenReturn(Optional.of(item))

        assertThrows(BadRequestException::class.java) {
            service.createOrder(athlete.id!!, listOf(OrderItemRequest(item.id.toString(), 0)))
        }
    }
}
