package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.Mock
import org.mockito.Mockito.lenient
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.whenever
import pt.adcca.TestClock
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
import pt.adcca.model.Athlete
import pt.adcca.model.Coach
import pt.adcca.model.EquipmentItem
import pt.adcca.model.EquipmentKitGroup
import pt.adcca.model.EquipmentOrder
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.OrderItem
import pt.adcca.model.OrderKit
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

    @Mock
    private lateinit var invoiceLineItemRepository: pt.adcca.repository.InvoiceLineItemRepository

    @Mock
    private lateinit var invoiceAdjustmentService: InvoiceAdjustmentService

    @BeforeEach
    fun setUp() {
        service = EquipmentOrderService(
            equipmentOrderRepository,
            athleteRepository,
            coachRepository,
            EquipmentOrderLineBuilder(equipmentItemRepository, kitGroupRepository),
            emailService,
            invoiceLineItemRepository,
            invoiceAdjustmentService,
            TestClock(),
        )
    }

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
            kits = emptyList(),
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

    private fun kitOf(name: String, price: String, vararg items: EquipmentItem) =
        EquipmentKitGroup(name, BigDecimal(price), items.toMutableSet())

    @Test
    fun `createOrder charges a chosen kit at the kit price and the other items one by one`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val shirt = createItemWithSizes("Camisola", BigDecimal("25.00"), listOf("8", "10"))
        val shorts = createItem("Calções", BigDecimal("15.00"))
        val bag = createItem("Mochila", BigDecimal("20.00"))

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(equipmentItemRepository.findById(bag.id!!)).thenReturn(Optional.of(bag))
        whenever(kitGroupRepository.findAllWithItemsByName(listOf("Futsal")))
            .thenReturn(listOf(kitOf("Futsal", "30.00", shirt, shorts)))
        whenever(equipmentOrderRepository.save(any<EquipmentOrder>())).thenAnswer { it.arguments[0] }

        val result = service.createOrder(
            athleteId = athlete.id!!,
            coachId = null,
            recipientName = null,
            kits = listOf(OrderKitRequest("Futsal", 1, mapOf(shirt.id.toString() to "10"))),
            items = listOf(OrderItemRequest(bag.id.toString(), 1)),
        )

        // kit 30 (not 25 + 15) + bag 20
        assertEquals(0, BigDecimal("50.00").compareTo(result.totalAmount))
        assertEquals(listOf("Futsal"), result.kits.map { it.group })
        assertEquals(0, BigDecimal("30.00").compareTo(result.kits[0].price))
        val kitLines = result.items.filter { it.kitGroup == "Futsal" }
        assertEquals(setOf("Camisola", "Calções"), kitLines.map { it.name }.toSet())
        assertEquals("10", kitLines.single { it.name == "Camisola" }.size)
        assertEquals(null, result.items.single { it.name == "Mochila" }.kitGroup)
    }

    @Test
    fun `createOrder charges two kits that share an item in full`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val shirt = createItem("Camisola", BigDecimal("25.00"))
        val shorts = createItem("Calções", BigDecimal("15.00"))
        val socks = createItem("Meias", BigDecimal("8.00"))

        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(kitGroupRepository.findAllWithItemsByName(listOf("Futsal", "Voleibol"))).thenReturn(
            listOf(kitOf("Futsal", "30.00", shirt, shorts), kitOf("Voleibol", "28.00", shirt, socks)),
        )
        whenever(equipmentOrderRepository.save(any<EquipmentOrder>())).thenAnswer { it.arguments[0] }

        val result = service.createOrder(
            athleteId = athlete.id!!,
            coachId = null,
            recipientName = null,
            kits = listOf(OrderKitRequest("Futsal"), OrderKitRequest("Voleibol")),
            items = emptyList(),
        )

        assertEquals(0, BigDecimal("58.00").compareTo(result.totalAmount))
        assertEquals(4, result.items.size)
        assertEquals(2, result.items.count { it.name == "Camisola" })
    }

    @Test
    fun `createOrder refuses a kit that does not exist`() {
        val athlete = createAthlete(createParent())
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(kitGroupRepository.findAllWithItemsByName(listOf("Fantasma"))).thenReturn(emptyList())

        assertThrows(NotFoundException::class.java) {
            service.createOrder(athlete.id!!, null, null, listOf(OrderKitRequest("Fantasma")), emptyList())
        }
    }

    @Test
    fun `createOrder refuses a kit named twice`() {
        val athlete = createAthlete(createParent())
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))

        assertThrows(BadRequestException::class.java) {
            service.createOrder(
                athlete.id!!, null, null,
                listOf(OrderKitRequest("Futsal"), OrderKitRequest("Futsal")), emptyList(),
            )
        }
    }

    @Test
    fun `createOrder refuses a kit without its size`() {
        val athlete = createAthlete(createParent())
        val shirt = createItemWithSizes("Camisola", BigDecimal("25.00"), listOf("8", "10"))
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(kitGroupRepository.findAllWithItemsByName(listOf("Futsal")))
            .thenReturn(listOf(kitOf("Futsal", "30.00", shirt)))

        assertThrows(BadRequestException::class.java) {
            service.createOrder(athlete.id!!, null, null, listOf(OrderKitRequest("Futsal")), emptyList())
        }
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
                kits = emptyList(),
                items = listOf(OrderItemRequest(item.id.toString(), 1)),
            )
        }
    }

    @Test
    fun `createOrder refuses more than the maximum quantity on a line`() {
        val coach = createCoach()
        val item = createItem("Polo", BigDecimal("30.00"))

        whenever(coachRepository.findById(coach.id!!)).thenReturn(Optional.of(coach))
        whenever(equipmentItemRepository.findById(item.id!!)).thenReturn(Optional.of(item))

        assertThrows(BadRequestException::class.java) {
            service.createOrder(
                athleteId = null,
                coachId = coach.id!!,
                recipientName = null,
                kits = emptyList(),
                items = listOf(OrderItemRequest(item.id.toString(), EquipmentOrderLineBuilder.MAX_QUANTITY + 1)),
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
            kits = emptyList(),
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
            kits = emptyList(),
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
                kits = emptyList(),
                items = listOf(OrderItemRequest("fake", 1)),
            )
        }
    }

    @Test
    fun `createOrder throws when athlete not found`() {
        val id = UUID.randomUUID()
        whenever(athleteRepository.findById(id)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.createOrder(id, null, null, emptyList(), listOf(OrderItemRequest("fake-id", 1)))
        }
    }

    @Test
    fun `createOrder throws when items list is empty`() {
        val parent = createParent()
        val athlete = createAthlete(parent)

        assertThrows(BadRequestException::class.java) {
            service.createOrder(athlete.id!!, null, null, emptyList(), emptyList())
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
            service.createOrder(athlete.id!!, null, null, emptyList(), listOf(OrderItemRequest(fakeItemId.toString(), 1)))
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
            service.createOrder(athlete.id!!, null, null, emptyList(), listOf(OrderItemRequest(item.id.toString(), 0)))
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
            service.createOrder(athlete.id!!, null, null, emptyList(), listOf(OrderItemRequest(item.id.toString(), 1, null)))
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
            service.createOrder(athlete.id!!, null, null, emptyList(), listOf(OrderItemRequest(item.id.toString(), 1, "XXL")))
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
            kits = emptyList(),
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
    fun `listBySeason keeps only orders whose billingMonth falls in the season window`() {
        // Season 2025/2026 window = 2025-08-01 .. 2026-07-31
        fun order(month: String): EquipmentOrder {
            val o = EquipmentOrder(
                athlete = null, parent = null, items = emptyList(),
                totalAmount = BigDecimal("10.00"), billingMonth = month,
            )
            o.id = UUID.randomUUID()
            return o
        }
        val aug2025 = order("2025-08") // boundary start → in
        val jul2026 = order("2026-07") // boundary end → in
        val jul2025 = order("2025-07") // prior season → out
        val aug2026 = order("2026-08") // next season → out

        whenever(equipmentOrderRepository.findAllByOrderByCreatedAtDesc())
            .thenReturn(listOf(aug2025, jul2026, jul2025, aug2026))

        val result = service.listBySeason("2025/2026")

        assertEquals(2, result.size)
        assertEquals(setOf(aug2025.id, jul2026.id), result.map { it.id }.toSet())
    }

    @Test
    fun `bulkUpdate updates the status of multiple orders and leaves their payment alone`() {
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

        val result = service.bulkUpdate(ids, EquipmentOrderStatus.COMPLETED)

        assertEquals(2, result.size)
        result.forEach {
            assertEquals(EquipmentOrderStatus.COMPLETED, it.status)
        }
        assertEquals(PaymentStatus.NOT_INVOICED, order1.paymentStatus)
        assertEquals(PaymentStatus.INVOICED, order2.paymentStatus)
    }

    // --- sendPickupEmails ---

    private fun orderFor(parent: Parent? = null, coach: Coach? = null, recipientName: String? = null): EquipmentOrder {
        val order = EquipmentOrder(
            athlete = null,
            parent = parent,
            coach = coach,
            recipientName = recipientName,
            kits = emptyList(),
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

    private fun orderWith(vararg lines: OrderItem): EquipmentOrder {
        val order = EquipmentOrder(items = lines.toList(), totalAmount = BigDecimal.ZERO, billingMonth = "2026-11")
        order.id = UUID.randomUUID()
        whenever(equipmentOrderRepository.findById(order.id!!)).thenReturn(Optional.of(order))
        lenient().`when`(equipmentOrderRepository.save(any<EquipmentOrder>())).thenAnswer { it.arguments[0] }
        return order
    }

    @Test
    fun `updateItems refuses an order that is already invoiced or paid`() {
        for (status in listOf(PaymentStatus.INVOICED, PaymentStatus.PAID)) {
            val order = orderWith(OrderItem(UUID.randomUUID().toString(), "Boné", 1, BigDecimal("10.00")))
            order.paymentStatus = status

            assertThrows(BadRequestException::class.java) {
                service.updateItems(order.id!!, emptyList(), emptyList())
            }
            org.mockito.kotlin.verify(equipmentOrderRepository, org.mockito.kotlin.never()).save(order)
        }
    }

    @Test
    fun `updateItems keeps a loose line whose item was deleted as it was bought`() {
        val goneId = UUID.randomUUID()
        val bag = createItem("Mochila", BigDecimal("20.00"))
        val order = orderWith(OrderItem(goneId.toString(), "Boné", 1, BigDecimal("10.00")))
        whenever(equipmentItemRepository.existsById(goneId)).thenReturn(false)
        whenever(equipmentItemRepository.findById(bag.id!!)).thenReturn(Optional.of(bag))

        val result = service.updateItems(
            order.id!!,
            kits = emptyList(),
            items = listOf(OrderItemRequest(goneId.toString(), 2), OrderItemRequest(bag.id.toString(), 1)),
        )

        assertEquals(listOf("Boné", "Mochila"), result.items.map { it.name })
        assertEquals(2, result.items[0].quantity)
        // 10*2 + 20
        assertEquals(0, BigDecimal("40.00").compareTo(result.totalAmount))
    }

    @Test
    fun `updateItems still rejects an unknown item that is not on the order`() {
        val order = orderWith()
        val unknown = UUID.randomUUID()
        whenever(equipmentItemRepository.findById(unknown)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.updateItems(order.id!!, emptyList(), listOf(OrderItemRequest(unknown.toString(), 1)))
        }
    }

    @Test
    fun `updateItems keeps a deleted kit item on the order's kit lines`() {
        val goneId = UUID.randomUUID()
        val shorts = createItem("Calções", BigDecimal("15.00"))
        val order = orderWith(
            OrderItem(goneId.toString(), "Camisola", 1, BigDecimal("25.00"), isKitItem = true, kitGroup = "Futsal"),
            OrderItem(shorts.id.toString(), "Calções", 1, BigDecimal("15.00"), isKitItem = true, kitGroup = "Futsal"),
        )
        whenever(equipmentItemRepository.existsById(goneId)).thenReturn(false)
        whenever(equipmentItemRepository.existsById(shorts.id!!)).thenReturn(true)
        whenever(kitGroupRepository.findAllWithItemsByName(listOf("Futsal")))
            .thenReturn(listOf(kitOf("Futsal", "30.00", shorts)))

        val result = service.updateItems(order.id!!, listOf(OrderKitRequest("Futsal", 2, emptyMap())), emptyList())

        assertEquals(setOf("Camisola", "Calções"), result.items.map { it.name }.toSet())
        assertEquals(listOf(2, 2), result.items.map { it.quantity })
        assertEquals(0, BigDecimal("60.00").compareTo(result.totalAmount))
    }

    @Test
    fun `createOrder multiplies each kit item by how many of it the kit holds`() {
        val parent = createParent()
        val athlete = createAthlete(parent)
        val shirt = createItem("Camisola", BigDecimal("25.00"))
        val sweat = createItem("Sweat", BigDecimal("30.00"))
        val group = EquipmentKitGroup("Futsal", BigDecimal("70.00"), mutableSetOf(shirt, sweat), mutableMapOf(shirt.id!! to 2))
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(kitGroupRepository.findAllWithItemsByName(listOf("Futsal"))).thenReturn(listOf(group))
        whenever(equipmentOrderRepository.save(any<EquipmentOrder>())).thenAnswer { it.arguments[0] }

        val result = service.createOrder(
            athleteId = athlete.id!!,
            coachId = null,
            recipientName = null,
            kits = listOf(OrderKitRequest("Futsal", 3, emptyMap())),
            items = emptyList(),
        )

        assertEquals(mapOf("Camisola" to 6, "Sweat" to 3), result.items.associate { it.name to it.quantity })
        // three kits at the kit price, whatever the items inside
        assertEquals(0, BigDecimal("210.00").compareTo(result.totalAmount))
    }

    @Test
    fun `updateItems keeps a deleted kit item at its count per kit`() {
        val goneId = UUID.randomUUID()
        val shorts = createItem("Calções", BigDecimal("15.00"))
        val order = orderWith(
            OrderItem(goneId.toString(), "Camisola", 4, BigDecimal("25.00"), isKitItem = true, kitGroup = "Futsal"),
            OrderItem(shorts.id.toString(), "Calções", 2, BigDecimal("15.00"), isKitItem = true, kitGroup = "Futsal"),
        )
        order.kits = listOf(OrderKit("Futsal", 2, BigDecimal("30.00")))
        whenever(equipmentItemRepository.existsById(goneId)).thenReturn(false)
        whenever(equipmentItemRepository.existsById(shorts.id!!)).thenReturn(true)
        whenever(kitGroupRepository.findAllWithItemsByName(listOf("Futsal")))
            .thenReturn(listOf(kitOf("Futsal", "30.00", shorts)))

        val result = service.updateItems(order.id!!, listOf(OrderKitRequest("Futsal", 3, emptyMap())), emptyList())

        // two shirts per kit (4 over 2 kits), now three kits
        assertEquals(6, result.items.first { it.name == "Camisola" }.quantity)
        assertEquals(3, result.items.first { it.name == "Calções" }.quantity)
    }

    @Test
    fun `sendPickupEmails lists only the chosen lines still to hand over`() {
        val parent = createParent()
        val order = orderFor(parent = parent)
        order.items = listOf(
            OrderItem("a", "Camisola", 1, delivered = true),
            OrderItem("b", "Calções", 1),
            OrderItem("c", "Meias", 1),
        )
        whenever(equipmentOrderRepository.findAllById(listOf(order.id!!))).thenReturn(listOf(order))
        whenever(emailService.sendEquipmentPickupReady(any(), any(), any())).thenReturn(true)
        whenever(equipmentOrderRepository.save(any<EquipmentOrder>())).thenAnswer { it.arguments[0] }

        service.sendPickupEmails(listOf(order.id!!), lineIndexes = listOf(0, 2))

        val lines = org.mockito.kotlin.argumentCaptor<EquipmentEmailLines>()
        org.mockito.kotlin.verify(emailService).sendEquipmentPickupReady(any(), any(), lines.capture())
        assertEquals(listOf("Meias"), lines.firstValue.extras.map { it.name })
    }

    @Test
    fun `sendPickupEmails skips an order with nothing left to hand over`() {
        val order = orderFor(parent = createParent())
        order.items = order.items.map { it.copy(delivered = true) }
        whenever(equipmentOrderRepository.findAllById(listOf(order.id!!))).thenReturn(listOf(order))

        val result = service.sendPickupEmails(listOf(order.id!!))

        assertEquals(1, result.skipped)
        org.mockito.kotlin.verifyNoInteractions(emailService)
    }

    @Test
    fun `updateItems keeps a delivered line ticked and completes the order when the rest is dropped`() {
        val shirt = createItem("Camisola", BigDecimal("20.00"))
        val gone = createItem("Mochila", BigDecimal("15.00"))
        val order = orderWith(
            OrderItem(shirt.id.toString(), "Camisola", 1, BigDecimal("20.00"), delivered = true, deliveredOn = LocalDate.of(2026, 12, 3)),
            OrderItem(gone.id.toString(), "Mochila", 1, BigDecimal("15.00")),
        )
        order.status = EquipmentOrderStatus.PARTIALLY_DELIVERED
        lenient().`when`(equipmentItemRepository.existsById(any())).thenReturn(true)
        whenever(equipmentItemRepository.findById(shirt.id!!)).thenReturn(Optional.of(shirt))

        val result = service.updateItems(order.id!!, emptyList(), listOf(OrderItemRequest(shirt.id.toString(), 1)))

        assertEquals(EquipmentOrderStatus.COMPLETED, result.status)
        assertEquals(LocalDate.of(2026, 12, 3), result.items.single().deliveredOn)
    }

    @Test
    fun `deleteOrder refuses an order with a delivered line`() {
        val order = orderWith(OrderItem("a", "Camisola", 1, delivered = true))
        assertThrows(BadRequestException::class.java) { service.deleteOrder(order.id!!) }
    }
}
