package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.Optional
import java.util.UUID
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
import pt.adcca.model.Athlete
import pt.adcca.model.Coach
import pt.adcca.model.EquipmentItem
import pt.adcca.model.EquipmentOrder
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.OrderItem
import pt.adcca.model.Parent
import pt.adcca.model.PaymentStatus
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EquipmentItemRepository
import pt.adcca.repository.EquipmentOrderRepository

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
    private lateinit var coachRepository: CoachRepository

    @Mock
    private lateinit var kitGroupRepository: pt.adcca.repository.EquipmentKitGroupRepository

    @Mock
    private lateinit var emailService: EmailService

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

    private fun createCoach(): Coach {
        val coach = Coach(name = "Carlos", phone = "912345678")
        coach.id = UUID.randomUUID()
        return coach
    }

    private fun createItem(name: String, price: BigDecimal): EquipmentItem {
        val item = EquipmentItem(name = name, category = "Kit", price = price, sortOrder = 1)
        item.id = UUID.randomUUID()
        return item
    }

    private fun createItemWithSizes(name: String, price: BigDecimal, sizes: List<String>): EquipmentItem {
        val item = EquipmentItem(name = name, category = "Kit", price = price, sortOrder = 1, availableSizes = sizes)
        item.id = UUID.randomUUID()
        return item
    }

    @Test
    fun `createOrder calculates total and sets billing month for athlete`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val item1 = createItem("Camisola", BigDecimal("25.00"))
        val item2 = createItem("Calções", BigDecimal("15.00"))

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(equipmentItemRepository.findById(item1.id!!)).thenReturn(Optional.of(item1))
        whenever(equipmentItemRepository.findById(item2.id!!)).thenReturn(Optional.of(item2))
        whenever(equipmentOrderRepository.save(any<EquipmentOrder>())).thenAnswer { it.arguments[0] }

        val result = service.createOrder(
            athleteId = athlete.id!!,
            coachId = null,
            recipientName = null,
            items = listOf(
                OrderItemRequest(item1.id.toString(), 2),
                OrderItemRequest(item2.id.toString(), 1),
            ),
        )

        // 25*2 + 15*1 = 65
        assertEquals(0, BigDecimal("65.00").compareTo(result.totalAmount))
        assertEquals(parent, result.parent)
        assertEquals(athlete, result.athlete)
        assertEquals(PaymentStatus.NOT_INVOICED, result.paymentStatus)
    }

    @Test
    fun `createOrder charges a complete kit at the kit-group price and stores it`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val shirt = createItem("Camisola", BigDecimal("25.00")).apply { isKitItem = true; kitGroup = "Futsal" }
        val shorts = createItem("Calções", BigDecimal("15.00")).apply { isKitItem = true; kitGroup = "Futsal" }
        val bag = createItem("Mochila", BigDecimal("20.00"))

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        listOf(shirt, shorts, bag).forEach {
            whenever(equipmentItemRepository.findById(it.id!!)).thenReturn(Optional.of(it))
        }
        whenever(equipmentItemRepository.findByKitGroup("Futsal")).thenReturn(listOf(shirt, shorts))
        whenever(kitGroupRepository.findAllById(listOf("Futsal")))
            .thenReturn(listOf(pt.adcca.model.EquipmentKitGroup("Futsal", BigDecimal("30.00"), "Futsal")))
        whenever(equipmentOrderRepository.save(any<EquipmentOrder>())).thenAnswer { it.arguments[0] }

        val result = service.createOrder(
            athleteId = athlete.id!!,
            coachId = null,
            recipientName = null,
            items = listOf(
                OrderItemRequest(shirt.id.toString(), 1),
                OrderItemRequest(shorts.id.toString(), 1),
                OrderItemRequest(bag.id.toString(), 1),
            ),
        )

        // kit 30 (not 25 + 15) + bag 20
        assertEquals(0, BigDecimal("50.00").compareTo(result.totalAmount))
        assertEquals(1, result.kits.size)
        assertEquals("Futsal", result.kits[0].group)
        assertEquals(0, BigDecimal("30.00").compareTo(result.kits[0].price))
    }

    @Test
    fun `createOrder refuses an item that is no longer active`() {
        val coach = createCoach()
        val item = createItem("Old Polo", BigDecimal("30.00")).also { it.active = false }

        whenever(coachRepository.findById(coach.id!!)).thenReturn(Optional.of(coach))
        whenever(equipmentItemRepository.findById(item.id!!)).thenReturn(Optional.of(item))

        assertThrows(BadRequestException::class.java) {
            service.createOrder(
                athleteId = null,
                coachId = coach.id!!,
                recipientName = null,
                items = listOf(OrderItemRequest(item.id.toString(), 1)),
            )
        }
    }

    @Test
    fun `createOrder works for coach`() {
        val coach = createCoach()
        val item = createItem("Polo", BigDecimal("30.00"))

        whenever(coachRepository.findById(coach.id!!)).thenReturn(Optional.of(coach))
        whenever(equipmentItemRepository.findById(item.id!!)).thenReturn(Optional.of(item))
        whenever(equipmentOrderRepository.save(any<EquipmentOrder>())).thenAnswer { it.arguments[0] }

        val result = service.createOrder(
            athleteId = null,
            coachId = coach.id!!,
            recipientName = null,
            items = listOf(OrderItemRequest(item.id.toString(), 1)),
        )

        assertEquals(coach, result.coach)
        assertEquals(null, result.athlete)
        assertEquals(null, result.parent)
    }

    @Test
    fun `createOrder works for recipientName`() {
        val item = createItem("Mochila", BigDecimal("20.00"))

        whenever(equipmentItemRepository.findById(item.id!!)).thenReturn(Optional.of(item))
        whenever(equipmentOrderRepository.save(any<EquipmentOrder>())).thenAnswer { it.arguments[0] }

        val result = service.createOrder(
            athleteId = null,
            coachId = null,
            recipientName = "João Silva",
            items = listOf(OrderItemRequest(item.id.toString(), 2)),
        )

        assertEquals("João Silva", result.recipientName)
        assertEquals(null, result.athlete)
        assertEquals(null, result.coach)
        assertEquals(0, BigDecimal("40.00").compareTo(result.totalAmount))
    }

    @Test
    fun `createOrder throws when no recipient specified`() {
        assertThrows(BadRequestException::class.java) {
            service.createOrder(
                athleteId = null,
                coachId = null,
                recipientName = null,
                items = listOf(OrderItemRequest("fake", 1)),
            )
        }
    }

    @Test
    fun `createOrder throws when athlete not found`() {
        val id = UUID.randomUUID()
        whenever(athleteRepository.findById(id)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.createOrder(id, null, null, listOf(OrderItemRequest("fake-id", 1)))
        }
    }

    @Test
    fun `createOrder throws when items list is empty`() {
        val parent = createParent()
        val athlete = createAthlete(parent)

        assertThrows(BadRequestException::class.java) {
            service.createOrder(athlete.id!!, null, null, emptyList())
        }
    }

    @Test
    fun `createOrder throws when item not found`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val fakeItemId = UUID.randomUUID()

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(equipmentItemRepository.findById(fakeItemId)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.createOrder(athlete.id!!, null, null, listOf(OrderItemRequest(fakeItemId.toString(), 1)))
        }
    }

    @Test
    fun `createOrder throws when quantity less than 1`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val item = createItem("Camisola", BigDecimal("25.00"))

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(equipmentItemRepository.findById(item.id!!)).thenReturn(Optional.of(item))

        assertThrows(BadRequestException::class.java) {
            service.createOrder(athlete.id!!, null, null, listOf(OrderItemRequest(item.id.toString(), 0)))
        }
    }

    @Test
    fun `createOrder throws when size missing for sized item`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val item = createItemWithSizes("T-shirt", BigDecimal("25.00"), listOf("S", "M", "L"))

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(equipmentItemRepository.findById(item.id!!)).thenReturn(Optional.of(item))

        val ex = assertThrows(BadRequestException::class.java) {
            service.createOrder(athlete.id!!, null, null, listOf(OrderItemRequest(item.id.toString(), 1, null)))
        }
        assertEquals("Tamanho obrigatório para: T-shirt", ex.message)
    }

    @Test
    fun `createOrder throws when size invalid for item`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val item = createItemWithSizes("T-shirt", BigDecimal("25.00"), listOf("S", "M", "L"))

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(equipmentItemRepository.findById(item.id!!)).thenReturn(Optional.of(item))

        val ex = assertThrows(BadRequestException::class.java) {
            service.createOrder(athlete.id!!, null, null, listOf(OrderItemRequest(item.id.toString(), 1, "XXL")))
        }
        assertEquals("Tamanho inválido 'XXL' para: T-shirt", ex.message)
    }

    @Test
    fun `createOrder succeeds with valid size`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val item = createItemWithSizes("T-shirt", BigDecimal("25.00"), listOf("S", "M", "L"))

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(equipmentItemRepository.findById(item.id!!)).thenReturn(Optional.of(item))
        whenever(equipmentOrderRepository.save(any<EquipmentOrder>())).thenAnswer { it.arguments[0] }

        val result = service.createOrder(
            athleteId = athlete.id!!,
            coachId = null,
            recipientName = null,
            items = listOf(OrderItemRequest(item.id.toString(), 1, "M")),
        )

        assertEquals("M", result.items[0].size)
    }

    @Test
    fun `updateStatus allows any transition (free transitions)`() {
        val order = EquipmentOrder(
            athlete = null, parent = null, items = emptyList(),
            totalAmount = BigDecimal("50.00"), billingMonth = "2026-10",
            status = EquipmentOrderStatus.COMPLETED,
        )
        order.id = UUID.randomUUID()

        whenever(equipmentOrderRepository.findById(order.id!!)).thenReturn(Optional.of(order))
        whenever(equipmentOrderRepository.save(any<EquipmentOrder>())).thenAnswer { it.arguments[0] }

        val result = service.updateStatus(order.id!!, EquipmentOrderStatus.PENDING)
        assertEquals(EquipmentOrderStatus.PENDING, result.status)
    }

    @Test
    fun `updatePaymentStatus changes payment status`() {
        val order = EquipmentOrder(
            athlete = null, parent = null, items = emptyList(),
            totalAmount = BigDecimal("50.00"), billingMonth = "2026-10",
            status = EquipmentOrderStatus.PENDING,
            paymentStatus = PaymentStatus.NOT_INVOICED,
        )
        order.id = UUID.randomUUID()

        whenever(equipmentOrderRepository.findById(order.id!!)).thenReturn(Optional.of(order))
        whenever(equipmentOrderRepository.save(any<EquipmentOrder>())).thenAnswer { it.arguments[0] }

        val result = service.updatePaymentStatus(order.id!!, PaymentStatus.PAID)
        assertEquals(PaymentStatus.PAID, result.paymentStatus)
    }

    @Test
    fun `listBySeason keeps only orders whose billingMonth falls in the season window`() {
        // Season 2025/2026 window = 2025-09-01 .. 2026-08-31
        fun order(month: String): EquipmentOrder {
            val o = EquipmentOrder(
                athlete = null, parent = null, items = emptyList(),
                totalAmount = BigDecimal("10.00"), billingMonth = month,
            )
            o.id = UUID.randomUUID()
            return o
        }
        val sept2025 = order("2025-09") // boundary start → in
        val aug2026 = order("2026-08") // boundary end → in
        val aug2025 = order("2025-08") // prior season → out
        val sept2026 = order("2026-09") // next season → out

        whenever(equipmentOrderRepository.findAllByOrderByCreatedAtDesc())
            .thenReturn(listOf(sept2025, aug2026, aug2025, sept2026))

        val result = service.listBySeason("2025/2026")

        assertEquals(2, result.size)
        assertEquals(setOf(sept2025.id, aug2026.id), result.map { it.id }.toSet())
    }

    @Test
    fun `bulkUpdate updates status and paymentStatus for multiple orders`() {
        val order1 = EquipmentOrder(
            athlete = null, parent = null, items = emptyList(),
            totalAmount = BigDecimal("30.00"), billingMonth = "2026-10",
            status = EquipmentOrderStatus.PENDING,
            paymentStatus = PaymentStatus.NOT_INVOICED,
        )
        order1.id = UUID.randomUUID()

        val order2 = EquipmentOrder(
            athlete = null, parent = null, items = emptyList(),
            totalAmount = BigDecimal("40.00"), billingMonth = "2026-10",
            status = EquipmentOrderStatus.AWAITING,
            paymentStatus = PaymentStatus.INVOICED,
        )
        order2.id = UUID.randomUUID()

        val ids = listOf(order1.id!!, order2.id!!)
        whenever(equipmentOrderRepository.findAllById(ids)).thenReturn(listOf(order1, order2))
        whenever(equipmentOrderRepository.saveAll(any<List<EquipmentOrder>>())).thenAnswer { it.arguments[0] }

        val result = service.bulkUpdate(ids, EquipmentOrderStatus.COMPLETED, PaymentStatus.PAID)

        assertEquals(2, result.size)
        result.forEach {
            assertEquals(EquipmentOrderStatus.COMPLETED, it.status)
            assertEquals(PaymentStatus.PAID, it.paymentStatus)
        }
    }

    @Test
    fun `bulkUpdate throws when no field to update`() {
        assertThrows(BadRequestException::class.java) {
            service.bulkUpdate(listOf(UUID.randomUUID()), null, null)
        }
    }

    // --- sendPickupEmails ---

    private fun orderFor(parent: Parent? = null, coach: Coach? = null, recipientName: String? = null): EquipmentOrder {
        val order = EquipmentOrder(
            athlete = null,
            parent = parent,
            coach = coach,
            recipientName = recipientName,
            items = listOf(OrderItem(itemId = UUID.randomUUID().toString(), name = "Camisola", quantity = 1)),
            totalAmount = BigDecimal("25.00"),
            billingMonth = "2026-10",
        )
        order.id = UUID.randomUUID()
        return order
    }

    @Test
    fun `sendPickupEmails emails the parent and stamps the order on success`() {
        val parent = createParent()
        val order = orderFor(parent = parent)
        whenever(equipmentOrderRepository.findAllById(listOf(order.id!!))).thenReturn(listOf(order))
        whenever(emailService.sendEquipmentPickupReady(any(), any(), any())).thenReturn(true)
        whenever(equipmentOrderRepository.save(any<EquipmentOrder>())).thenAnswer { it.arguments[0] }

        val result = service.sendPickupEmails(listOf(order.id!!))

        assertEquals(1, result.sent)
        assertEquals(0, result.skipped)
        assertEquals(0, result.failed)
        org.junit.jupiter.api.Assertions.assertNotNull(order.pickupEmailSentAt)
        org.mockito.kotlin.verify(emailService)
            .sendEquipmentPickupReady(org.mockito.kotlin.eq("maria@test.com"), org.mockito.kotlin.eq("Maria"), any())
    }

    @Test
    fun `sendPickupEmails emails the coach for a coach order`() {
        val coach = createCoach().apply { email = "carlos@adcca.pt" }
        val order = orderFor(coach = coach)
        whenever(equipmentOrderRepository.findAllById(listOf(order.id!!))).thenReturn(listOf(order))
        whenever(emailService.sendEquipmentPickupReady(any(), any(), any())).thenReturn(true)
        whenever(equipmentOrderRepository.save(any<EquipmentOrder>())).thenAnswer { it.arguments[0] }

        val result = service.sendPickupEmails(listOf(order.id!!))

        assertEquals(1, result.sent)
        org.mockito.kotlin.verify(emailService)
            .sendEquipmentPickupReady(org.mockito.kotlin.eq("carlos@adcca.pt"), org.mockito.kotlin.eq("Carlos"), any())
    }

    @Test
    fun `sendPickupEmails skips free-text and email-less recipients without stamping`() {
        val freeText = orderFor(recipientName = "Avó da Inês")
        val coachNoEmail = orderFor(coach = createCoach()) // coach has no email
        whenever(equipmentOrderRepository.findAllById(any<List<UUID>>()))
            .thenReturn(listOf(freeText, coachNoEmail))

        val result = service.sendPickupEmails(listOf(freeText.id!!, coachNoEmail.id!!))

        assertEquals(0, result.sent)
        assertEquals(2, result.skipped)
        assertEquals(0, result.failed)
        org.mockito.kotlin.verify(emailService, org.mockito.kotlin.never())
            .sendEquipmentPickupReady(any(), any(), any())
        org.mockito.kotlin.verify(equipmentOrderRepository, org.mockito.kotlin.never())
            .save(any<EquipmentOrder>())
    }

    @Test
    fun `sendPickupEmails counts a failed send and does not stamp the order`() {
        val parent = createParent()
        val order = orderFor(parent = parent)
        whenever(equipmentOrderRepository.findAllById(listOf(order.id!!))).thenReturn(listOf(order))
        whenever(emailService.sendEquipmentPickupReady(any(), any(), any())).thenReturn(false)

        val result = service.sendPickupEmails(listOf(order.id!!))

        assertEquals(0, result.sent)
        assertEquals(1, result.failed)
        org.junit.jupiter.api.Assertions.assertNull(order.pickupEmailSentAt)
        org.mockito.kotlin.verify(equipmentOrderRepository, org.mockito.kotlin.never())
            .save(any<EquipmentOrder>())
    }

    @Test
    fun `sendPickupEmails throws when some ids are not found`() {
        whenever(equipmentOrderRepository.findAllById(any<List<UUID>>())).thenReturn(emptyList())

        assertThrows(NotFoundException::class.java) {
            service.sendPickupEmails(listOf(UUID.randomUUID()))
        }
    }
}
