package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import org.springframework.context.ApplicationEventPublisher
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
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

/** The booking engine over an in-memory store of bookings. */
class FeriasDesportivasEnrollmentServiceTest {

    private val store = mutableListOf<FeriasDesportivasEnrollment>()
    private val enrollmentRepository = mock<FeriasDesportivasEnrollmentRepository>()
    private val editionRepository = mock<FeriasDesportivasEditionRepository>()
    private val parentRepository = mock<ParentRepository>()
    private val athleteRepository = mock<AthleteRepository>()
    private val emailService = mock<EmailService>()
    private val eventPublisher = mock<ApplicationEventPublisher>()
    private val invoiceLineItemRepository = mock<InvoiceLineItemRepository>()
    private val invoiceAdjustmentService = mock<InvoiceAdjustmentService>()
    private val billing = mock<FeriasBillingService>()
    private val offers = mutableListOf<pt.adcca.model.FeriasOffer>()
    private val offerRepository = mock<pt.adcca.repository.FeriasOfferRepository>()
    private val availability = FeriasAvailability(enrollmentRepository, offerRepository)

    /** 1 July 2026, 10:00 in Lisbon. */
    private val clock = java.time.Clock.fixed(java.time.Instant.parse("2026-07-01T09:00:00Z"), pt.adcca.config.BusinessTime.ZONE_ID)

    private val siblings = FeriasSiblingService(enrollmentRepository, eventPublisher)

    private val service = FeriasDesportivasEnrollmentService(
        invoiceLineItemRepository = invoiceLineItemRepository,
        invoiceAdjustmentService = invoiceAdjustmentService,
        eventPublisher = eventPublisher,
        enrollmentRepository = enrollmentRepository,
        editionRepository = editionRepository,
        parentRepository = parentRepository,
        athleteRepository = athleteRepository,
        availability = availability,
        billing = billing,
        siblings = siblings,
        offerRepository = offerRepository,
    )

    private val waitlist = FeriasWaitlistService(
        offerRepository, enrollmentRepository, editionRepository, availability, service, siblings, eventPublisher, clock,
    )

    private val maria = parent("Maria")
    private val joana = parent("Joana")

    /** Mon 6 to Wed 15 July 2026: a full week, then a three-day one. */
    private val edition = FeriasDesportivasEdition(
        name = "Férias Verão 2026",
        type = FeriasDesportivasType.SUMMER,
        startDate = LocalDate.of(2026, 7, 6),
        endDate = LocalDate.of(2026, 7, 15),
        season = "2025/2026",
        pricePerDayAthlete = BigDecimal("25.00"),
        pricePerDayNonAthlete = BigDecimal("30.00"),
        pricePerWeekAthlete = BigDecimal("90.00"),
        pricePerWeekNonAthlete = BigDecimal("110.00"),
    ).also { it.id = UUID.randomUUID() }

    private fun parent(name: String) = Parent(name = name, email = "$name@test.com", relation = ParentRelation.MAE)
        .also { it.id = UUID.randomUUID() }

    private fun july(vararg days: Int) = days.map { LocalDate.of(2026, 7, it) }

    @BeforeEach
    fun setUp() {
        whenever(editionRepository.findByIdForUpdate(edition.id!!)).thenReturn(edition)
        listOf(maria, joana).forEach { whenever(parentRepository.findById(it.id!!)).thenReturn(Optional.of(it)) }
        whenever(enrollmentRepository.findByEditionId(any())).thenAnswer { store.toList() }
        whenever(enrollmentRepository.findByEditionIdAndParentId(any(), any())).thenAnswer { call ->
            store.filter { it.parent.id == call.arguments[1] }
        }
        whenever(enrollmentRepository.findByEditionIdAndWaitlistedTrueOrderByCreatedAtAsc(any())).thenAnswer {
            store.filter { it.waitlisted }.sortedBy { it.createdAt }
        }
        whenever(enrollmentRepository.findBySiblingGroupId(any())).thenAnswer { call ->
            store.filter { it.siblingGroupId == call.arguments[0] }
        }
        whenever(enrollmentRepository.findByEducatorClaimStatus(any())).thenAnswer { call ->
            store.filter { it.educatorClaimStatus == call.arguments[0] }
        }
        whenever(enrollmentRepository.findBySiblingClaimStatus(any())).thenAnswer { call ->
            store.filter { it.siblingClaimStatus == call.arguments[0] }
        }
        whenever(offerRepository.findByWaitlistedEnrollmentEditionIdAndStatus(any(), any())).thenAnswer { call ->
            offers.filter { it.status == call.arguments[1] }
        }
        whenever(offerRepository.findByWaitlistedEnrollmentIdAndStatus(any(), any())).thenAnswer { call ->
            offers.filter { it.waitlistedEnrollment.id == call.arguments[0] && it.status == call.arguments[1] }
        }
        whenever(offerRepository.findByStatusAndExpiresAtBefore(any(), any())).thenAnswer { call ->
            offers.filter { it.status == call.arguments[0] && it.expiresAt.isBefore(call.arguments[1] as java.time.Instant) }
        }
        whenever(offerRepository.findById(any())).thenAnswer { call -> Optional.ofNullable(offers.firstOrNull { it.id == call.arguments[0] }) }
        whenever(offerRepository.findByIdForUpdate(any())).thenAnswer { call -> offers.firstOrNull { it.id == call.arguments[0] } }
        whenever(offerRepository.findEditionIdById(any())).thenAnswer { call ->
            offers.firstOrNull { it.id == call.arguments[0] }?.waitlistedEnrollment?.edition?.id
        }
        whenever(offerRepository.findIdsByStatusAndExpiresAtBefore(any(), any())).thenAnswer { call ->
            offers.filter { it.status == call.arguments[0] && it.expiresAt.isBefore(call.arguments[1] as java.time.Instant) }
                .map { it.id!! }
        }
        whenever(offerRepository.saveAndFlush(any<pt.adcca.model.FeriasOffer>())).thenAnswer { call ->
            (call.arguments[0] as pt.adcca.model.FeriasOffer).also {
                if (it.id == null) it.id = UUID.randomUUID()
                if (offers.none { o -> o === it }) offers.add(it)
            }
        }
        whenever(enrollmentRepository.findById(any())).thenAnswer { call ->
            Optional.ofNullable(store.firstOrNull { it.id == call.arguments[0] })
        }
        val persist = { booking: FeriasDesportivasEnrollment ->
            if (booking.id == null) {
                booking.id = UUID.randomUUID()
                booking.createdAt = Instant.now().plusNanos(store.size.toLong())
            }
            if (store.none { it === booking }) store.add(booking)
            booking
        }
        whenever(enrollmentRepository.saveAndFlush(any<FeriasDesportivasEnrollment>()))
            .thenAnswer { persist(it.arguments[0] as FeriasDesportivasEnrollment) }
        whenever(enrollmentRepository.save(any<FeriasDesportivasEnrollment>()))
            .thenAnswer { persist(it.arguments[0] as FeriasDesportivasEnrollment) }
    }

    private fun book(
        parent: Parent = maria,
        name: String = "João",
        nif: String? = "123456789",
        days: List<LocalDate> = july(6, 7, 8),
        athlete: Boolean = false,
        sibling: Boolean = false,
        educator: Boolean? = null,
        fromPublicForm: Boolean = false,
    ) = service.enrollWithDays(
        editionId = edition.id!!,
        parentId = parent.id!!,
        athleteId = null,
        childName = name,
        childBirthDate = LocalDate.of(2015, 3, 10),
        childNif = nif,
        isAdccaAthlete = athlete,
        selectedDays = days,
        observations = null,
        siblingDiscount = sibling,
        educatorChild = educator,
        fromPublicForm = fromPublicForm,
    )

    @Test
    fun `prices a booking at its rate and keeps the rates it was made at`() {
        val result = book(days = july(6, 7, 8, 9, 10, 13), athlete = true)
        val booking = result.confirmed!!

        assertEquals(0, BigDecimal("115.00").compareTo(booking.totalAmount)) // week 90 + one day 25
        assertEquals("2026-07", booking.billingMonth)

        edition.pricePerDayAthlete = BigDecimal("99.00")
        service.reprice(booking)
        assertEquals(0, BigDecimal("115.00").compareTo(booking.totalAmount))
    }

    @Test
    fun `a second sign-up of the same child adds the days to the booking and reprices it`() {
        book(days = july(6, 7, 8))
        val second = book(days = july(9, 10))

        assertTrue(second.merged)
        assertEquals(1, store.size)
        assertEquals(july(6, 7, 8, 9, 10), second.confirmed!!.days())
        assertEquals(0, BigDecimal("110.00").compareTo(second.confirmed!!.totalAmount)) // the week, not 5 x 30
    }

    @Test
    fun `days already booked are refused`() {
        book(days = july(6, 7))
        assertThrows(ConflictException::class.java) { book(days = july(6, 7)) }
    }

    @Test
    fun `the same child from another guardian is refused`() {
        book(parent = maria)
        assertThrows(ConflictException::class.java) { book(parent = joana, days = july(9)) }
    }

    @Test
    fun `full days go to a separate waitlisted booking`() {
        edition.maxCapacity = 1
        edition.waitlistEnabled = true
        book(name = "Ana", nif = "111111111", days = july(6))

        val result = book(days = july(6, 7))

        assertEquals(july(7), result.confirmed!!.days())
        assertEquals(july(6), result.waitlisted!!.days())
        assertEquals(july(6), result.waitlistedDays)
    }

    @Test
    fun `a full day is refused without a waiting list`() {
        edition.maxCapacity = 1
        book(name = "Ana", nif = "111111111", days = july(6))

        assertThrows(BadRequestException::class.java) { book(days = july(6, 7)) }
    }

    @Test
    fun `an edition with no waiting list closes when every open day is full`() {
        edition.maxCapacity = 1
        whenever(editionRepository.save(any<FeriasDesportivasEdition>())).thenAnswer { it.arguments[0] }

        book(days = july(6, 7, 8, 9, 10, 13, 14, 15))

        assertFalse(edition.isOpen)
    }

    @Test
    fun `an edition closed because it was full reopens when a place frees`() {
        edition.maxCapacity = 1
        val ana = book(name = "Ana", nif = "111111111", days = july(6, 7, 8, 9, 10, 13, 14, 15)).confirmed!!
        assertFalse(edition.isOpen)

        service.cancelEnrollment(ana.id!!)
        waitlist.offerFreedPlaces(edition.id!!)

        assertTrue(edition.isOpen)
        assertFalse(edition.closedWhenFull)
    }

    @Test
    fun `an edition an admin closed stays closed when a place frees`() {
        edition.maxCapacity = 1
        val ana = book(name = "Ana", nif = "111111111", days = july(6)).confirmed!!
        edition.isOpen = false

        service.cancelEnrollment(ana.id!!)
        waitlist.offerFreedPlaces(edition.id!!)

        assertFalse(edition.isOpen)
    }

    @Test
    fun `a day that frees while a child holds an offer is offered to them once they answer`() {
        edition.maxCapacity = 1
        edition.waitlistEnabled = true
        val ana = book(name = "Ana", nif = "111111111", days = july(6)).confirmed!!
        val bia = book(parent = joana, name = "Bia", nif = "222222222", days = july(7)).confirmed!!
        val joao = book(days = july(6, 7))

        service.cancelEnrollment(ana.id!!)
        val first = waitlist.offerFreedPlaces(edition.id!!).single()
        service.cancelEnrollment(bia.id!!)
        assertEquals(emptyList<pt.adcca.model.FeriasOffer>(), waitlist.offerFreedPlaces(edition.id!!))

        waitlist.answer(first.id!!, maria, july(6))

        val second = offers.single { it.status == pt.adcca.model.FeriasOfferStatus.OPEN }
        assertEquals(joao.waitlisted!!.id, second.waitlistedEnrollment.id)
        assertEquals(listOf("2026-07-07"), second.days)
    }

    @Test
    fun `a freed day is offered and held, and accepting it joins the confirmed booking`() {
        edition.maxCapacity = 1
        edition.waitlistEnabled = true
        val ana = book(name = "Ana", nif = "111111111", days = july(6)).confirmed!!
        val joao = book(days = july(6, 7))

        service.cancelEnrollment(ana.id!!)
        val offer = waitlist.offerFreedPlaces(edition.id!!).single()

        assertEquals(listOf("2026-07-06"), offer.days)
        // Held: someone else signing up for it now waits behind.
        assertEquals(july(6), book(parent = joana, name = "Rui", nif = "222222222", days = july(6)).waitlistedDays)

        waitlist.answer(offer.id!!, maria, july(6))

        assertEquals(july(6, 7), joao.confirmed!!.days())
        assertEquals(FeriasDesportivasEnrollmentStatus.CANCELLED, joao.waitlisted!!.status)
    }

    @Test
    fun `a refused day leaves the waiting list and goes to the next child`() {
        edition.maxCapacity = 1
        edition.waitlistEnabled = true
        val ana = book(name = "Ana", nif = "111111111", days = july(6)).confirmed!!
        val joao = book(days = july(6, 7))
        val rui = book(parent = joana, name = "Rui", nif = "222222222", days = july(6))

        service.cancelEnrollment(ana.id!!)
        val first = waitlist.offerFreedPlaces(edition.id!!).single()
        assertEquals(joao.waitlisted!!.id, first.waitlistedEnrollment.id)

        waitlist.answer(first.id!!, maria, emptyList())

        assertEquals(FeriasDesportivasEnrollmentStatus.CANCELLED, joao.waitlisted!!.status)
        val next = offers.single { it.status == pt.adcca.model.FeriasOfferStatus.OPEN }
        assertEquals(rui.waitlisted!!.id, next.waitlistedEnrollment.id)
    }

    @Test
    fun `an unanswered offer expires and the days leave the waiting list`() {
        edition.maxCapacity = 1
        edition.waitlistEnabled = true
        val ana = book(name = "Ana", nif = "111111111", days = july(6)).confirmed!!
        val joao = book(days = july(6, 7))
        service.cancelEnrollment(ana.id!!)
        val offer = waitlist.offerFreedPlaces(edition.id!!).single()
        offer.expiresAt = java.time.Instant.parse("2026-06-30T00:00:00Z")

        FeriasOfferScheduler(waitlist).run()

        assertEquals(pt.adcca.model.FeriasOfferStatus.EXPIRED, offer.status)
        assertEquals(FeriasDesportivasEnrollmentStatus.CANCELLED, joao.waitlisted!!.status)
    }

    @Test
    fun `an offer answered while it expires stays answered, and can't be answered twice`() {
        edition.maxCapacity = 1
        edition.waitlistEnabled = true
        val ana = book(name = "Ana", nif = "111111111", days = july(6)).confirmed!!
        val joao = book(days = july(6, 7))
        service.cancelEnrollment(ana.id!!)
        val offer = waitlist.offerFreedPlaces(edition.id!!).single()

        waitlist.answer(offer.id!!, maria, july(6))
        offer.expiresAt = java.time.Instant.parse("2026-06-30T00:00:00Z")

        assertEquals(false, waitlist.expire(offer.id!!))
        assertEquals(pt.adcca.model.FeriasOfferStatus.ANSWERED, offer.status)
        assertEquals(july(6, 7), joao.confirmed!!.days())
        assertThrows<pt.adcca.error.BadRequestException> { waitlist.answer(offer.id!!, maria, july(6)) }
    }

    @Test
    fun `an offer that fails to expire doesn't hold back the others`() {
        val broken = mock<FeriasWaitlistService>()
        val first = UUID.randomUUID()
        val second = UUID.randomUUID()
        whenever(broken.expiredOfferIds()).thenReturn(listOf(first, second))
        whenever(broken.expire(first)).thenThrow(IllegalStateException("bad booking"))
        whenever(broken.expire(second)).thenReturn(true)

        FeriasOfferScheduler(broken).run()

        verify(broken).expire(second)
    }

    @Test
    fun `a place freed today is not offered for today, only for the days ahead`() {
        edition.maxCapacity = 1
        edition.waitlistEnabled = true
        val ana = book(name = "Ana", nif = "111111111", days = july(6)).confirmed!!
        val joao = book(days = july(6, 7))
        service.cancelEnrollment(ana.id!!)
        // Joao's waiting days now include today (1 July), which is no use any more.
        joao.waitlisted!!.selectedDays = listOf("2026-07-01", "2026-07-06")

        val offer = waitlist.offerFreedPlaces(edition.id!!).single()

        assertEquals(listOf("2026-07-06"), offer.days)
    }

    @Test
    fun `an offer is answered within 48 hours, or by 18h the day before`() {
        assertEquals(java.time.Instant.parse("2026-07-03T09:00:00Z"), waitlist.deadline(july(10).single()))
        assertEquals(java.time.Instant.parse("2026-07-01T17:00:00Z"), waitlist.deadline(july(2).single()))
    }

    @Test
    fun `the admin confirms waiting days directly`() {
        edition.maxCapacity = 1
        edition.waitlistEnabled = true
        val ana = book(name = "Ana", nif = "111111111", days = july(6)).confirmed!!
        val joao = book(days = july(6, 7))
        ana.status = FeriasDesportivasEnrollmentStatus.CANCELLED

        val confirmed = waitlist.confirmDirectly(joao.waitlisted!!.id!!)

        assertEquals(july(6, 7), confirmed.days())
    }

    @Test
    fun `refuses holidays, closed days and children outside the ages`() {
        assertThrows(BadRequestException::class.java) { book(days = listOf(LocalDate.of(2026, 7, 11))) } // Saturday
        assertThrows(BadRequestException::class.java) {
            service.enrollWithDays(
                editionId = edition.id!!, parentId = maria.id!!, athleteId = null, childName = "Bebé",
                childBirthDate = LocalDate.of(2022, 1, 1), isAdccaAthlete = false,
                selectedDays = july(6), observations = null,
            )
        }
    }

    @Test
    fun `the public form books from tomorrow on`() {
        val today = LocalDate.now()
        edition.startDate = today.minusDays(7)
        edition.endDate = today.plusDays(14)
        val todayOrNextWeekday = generateSequence(today) { it.plusDays(1) }.first { it.dayOfWeek.value <= 5 }
        if (todayOrNextWeekday == today) {
            assertThrows(BadRequestException::class.java) {
                service.enrollWithDays(
                    editionId = edition.id!!, parentId = maria.id!!, athleteId = null, childName = "João",
                    childBirthDate = LocalDate.of(2015, 3, 10), childNif = "123456789", isAdccaAthlete = false,
                    selectedDays = listOf(today), observations = null, fromPublicForm = true,
                )
            }
        }
    }

    @Test
    fun `a closed edition takes no bookings`() {
        edition.isOpen = false
        assertThrows(BadRequestException::class.java) { book() }
        verify(enrollmentRepository, never()).saveAndFlush(any<FeriasDesportivasEnrollment>())
    }

    @Test
    fun `an unknown edition is not found`() {
        assertThrows(NotFoundException::class.java) {
            service.enrollWithDays(
                editionId = UUID.randomUUID(), parentId = maria.id!!, athleteId = null, childName = "x",
                childBirthDate = LocalDate.of(2015, 1, 1), isAdccaAthlete = false,
                selectedDays = july(6), observations = null,
            )
        }
    }

    @Test
    fun `updateEnrollment updates the child's data`() {
        val booking = book().confirmed!!

        val result = service.updateEnrollment(
            enrollmentId = booking.id!!,
            childName = "Maria",
            childBirthDate = LocalDate.of(2016, 5, 20),
            observations = "Updated",
        )

        assertEquals("Maria", result.childName)
        assertEquals("Updated", result.observations)
    }

    @Test
    fun `cancelling twice is refused`() {
        val booking = book().confirmed!!
        service.cancelEnrollment(booking.id!!)
        assertThrows(BadRequestException::class.java) { service.cancelEnrollment(booking.id!!) }
    }

    @Test
    fun `deleteEnrollment is refused when a billed line is already paid`() {
        val booking = book().confirmed!!
        val line = mock<pt.adcca.model.InvoiceLineItem>()
        whenever(invoiceLineItemRepository.findByFeriasDesportivasEnrollmentId(booking.id!!)).thenReturn(listOf(line))
        whenever(invoiceAdjustmentService.removeChargesBeforeDeletion(listOf(line)))
            .thenThrow(ConflictException(pt.adcca.error.Messages.ENROLLMENT_PAID_CANCEL_FIRST))

        assertThrows(ConflictException::class.java) { service.deleteEnrollment(booking.id!!) }
        verify(enrollmentRepository, never()).delete(any<FeriasDesportivasEnrollment>())
    }

    @Test
    fun `deleteEnrollment is refused while money is owed back for the booking`() {
        val booking = book().confirmed!!
        whenever(billing.hasRefunds(booking.id!!)).thenReturn(true)

        assertThrows(BadRequestException::class.java) { service.deleteEnrollment(booking.id!!) }
        verify(enrollmentRepository, never()).delete(any<FeriasDesportivasEnrollment>())
    }

    @Test
    fun `deleting a waiting booking that held an offer offers its places again`() {
        edition.maxCapacity = 1
        edition.waitlistEnabled = true
        val ana = book(name = "Ana", nif = "111111111", days = july(6)).confirmed!!
        val joao = book(days = july(6, 7))
        service.cancelEnrollment(ana.id!!)
        waitlist.offerFreedPlaces(edition.id!!).single()
        org.mockito.Mockito.clearInvocations(eventPublisher)

        service.deleteEnrollment(joao.waitlisted!!.id!!)

        verify(eventPublisher).publishEvent(FeriasPlacesFreedEvent(edition.id!!))
    }

    @Test
    fun `a new NIF typed on one booking goes to the child's waiting booking too`() {
        edition.maxCapacity = 1
        edition.waitlistEnabled = true
        book(name = "Ana", nif = "111111111", days = july(6))
        val joao = book(days = july(6, 7))

        service.updateEnrollment(joao.confirmed!!.id!!, "João Silva", LocalDate.of(2015, 3, 10), "999999990", null)

        assertEquals("999999990", joao.waitlisted!!.childNif)
        assertEquals("João Silva", joao.waitlisted!!.childName)
        assertEquals(
            FeriasSiblingService.childKey(joao.confirmed!!),
            FeriasSiblingService.childKey(joao.waitlisted!!),
        )
    }

    @Test
    fun `an edit can't give a booking another child's NIF, nor an age outside the camps`() {
        book(name = "Ana", nif = "111111111", days = july(6))
        val joao = book(days = july(7)).confirmed!!

        assertThrows(ConflictException::class.java) {
            service.updateEnrollment(joao.id!!, "João", LocalDate.of(2015, 3, 10), "111111111", null)
        }
        assertThrows(BadRequestException::class.java) {
            service.updateEnrollment(joao.id!!, "João", LocalDate.of(2023, 3, 10), "123456789", null)
        }
    }

    @Test
    fun `deleteEnrollment of an unknown booking is not found`() {
        assertThrows(NotFoundException::class.java) { service.deleteEnrollment(UUID.randomUUID()) }
        assertNull(store.firstOrNull())
    }

    @Test
    fun `the admin changes a booking's days, repriced, and freed days are offered to the waitlist`() {
        edition.maxCapacity = 1
        edition.waitlistEnabled = true
        val joao = book(days = july(6, 7, 8, 9, 10)).confirmed!!
        val ana = book(name = "Ana", nif = "111111111", days = july(6))

        val changed = service.applyChange(joao.id!!, july(7, 8, 9, 10, 13), isAdccaAthlete = false)

        assertEquals(july(7, 8, 9, 10, 13), changed.days())
        assertEquals(0, BigDecimal("150.00").compareTo(changed.totalAmount)) // 5 days x 30, no full week
        val offer = waitlist.offerFreedPlaces(edition.id!!).single()
        assertEquals(ana.waitlisted!!.id, offer.waitlistedEnrollment.id)
    }

    @Test
    fun `the admin can't add a full day or leave a booking with none`() {
        edition.maxCapacity = 1
        book(name = "Ana", nif = "111111111", days = july(6))
        val joao = book(days = july(7)).confirmed!!

        assertThrows(BadRequestException::class.java) { service.applyChange(joao.id!!, july(6, 7), false) }
        assertThrows(BadRequestException::class.java) { service.applyChange(joao.id!!, emptyList(), false) }
    }

    @Test
    fun `changing the rate prices the booking at the edition's other rate`() {
        val joao = book(days = july(6)).confirmed!!

        val changed = service.applyChange(joao.id!!, july(6), isAdccaAthlete = true)

        assertTrue(changed.isAdccaAthlete)
        assertEquals(0, BigDecimal("25.00").compareTo(changed.totalAmount))
    }

    @Test
    fun `a sibling claim gives the edition's discount at once and waits for the admin`() {
        edition.siblingDiscountPercent = BigDecimal("10")

        val booking = book(days = july(6, 7, 8), sibling = true).confirmed!!

        assertTrue(booking.siblingDiscount)
        assertEquals(pt.adcca.model.SiblingClaimStatus.PENDING, booking.siblingClaimStatus)
        assertEquals(0, BigDecimal("81.00").compareTo(booking.totalAmount)) // 90 less 10%
        assertEquals(0, BigDecimal("90.00").compareTo(booking.grossAmount))
        assertEquals(listOf(booking), siblings.pendingClaims())
    }

    @Test
    fun `no claim without a discount on the edition`() {
        val booking = book(sibling = true).confirmed!!
        assertFalse(booking.siblingDiscount)
    }

    @Test
    fun `linked siblings all get the discount, and the one left alone loses it`() {
        edition.siblingDiscountPercent = BigDecimal("10")
        val joao = book(sibling = true).confirmed!!
        val ana = book(parent = joana, name = "Ana", nif = "111111111", days = july(6)).confirmed!!

        siblings.link(joao.id!!, listOf(ana.id!!))

        assertTrue(ana.siblingDiscount)
        assertEquals(0, BigDecimal("27.00").compareTo(ana.totalAmount))
        assertEquals(joao.siblingGroupId, ana.siblingGroupId)

        service.cancelEnrollment(ana.id!!)

        assertFalse(joao.siblingDiscount)
        assertEquals(0, BigDecimal("90.00").compareTo(joao.totalAmount))
    }

    @Test
    fun `the candidates say who is already linked, by the same booking the linked list shows`() {
        edition.siblingDiscountPercent = BigDecimal("10")
        edition.maxCapacity = 1
        edition.waitlistEnabled = true
        val joao = book(days = july(7), sibling = true).confirmed!!
        // Ana has a confirmed day and a day waiting for a place: two bookings, one child.
        book(parent = joana, name = "Rui", nif = "333333333", days = july(6))
        val ana = book(parent = joana, name = "Ana", nif = "111111111", days = july(6, 8))
        val tiago = book(name = "Tiago", nif = "222222222", days = july(9)).confirmed!!

        siblings.link(joao.id!!, listOf(ana.waitlisted!!.id!!))

        val candidates = siblings.candidates(joao.id!!).associateBy { it.booking.childName }
        assertEquals(true, candidates.getValue("Ana").linked)
        assertEquals(false, candidates.getValue("Tiago").linked)
        assertEquals(ana.confirmed!!.id, candidates.getValue("Ana").booking.id)
        assertEquals(listOf(ana.confirmed!!.id), service.siblingsOf(joao, joao.siblingGroupId!!).map { it.id })
        assertEquals(tiago.id, candidates.getValue("Tiago").booking.id)
    }

    @Test
    fun `a child can't be linked with a cancelled booking, nor with itself`() {
        edition.siblingDiscountPercent = BigDecimal("10")
        val joao = book(days = july(7), sibling = true).confirmed!!
        val ana = book(parent = joana, name = "Ana", nif = "111111111", days = july(6)).confirmed!!
        service.cancelEnrollment(ana.id!!)

        assertThrows(BadRequestException::class.java) { siblings.link(joao.id!!, listOf(ana.id!!)) }
        assertThrows(BadRequestException::class.java) { siblings.link(joao.id!!, listOf(joao.id!!)) }
        assertFalse(joao.siblingDiscount && joao.siblingClaimStatus == pt.adcca.model.SiblingClaimStatus.LINKED)
    }

    @Test
    fun `a rejected claim removes the discount and is not asked again`() {
        edition.siblingDiscountPercent = BigDecimal("10")
        val joao = book(days = july(6), sibling = true).confirmed!!

        siblings.reject(joao.id!!)
        assertFalse(joao.siblingDiscount)
        assertEquals(0, BigDecimal("30.00").compareTo(joao.totalAmount))

        book(days = july(7), sibling = true)
        assertFalse(joao.siblingDiscount)
    }

    @Test
    fun `the educator and sibling discounts never add up, the bigger one applies`() {
        edition.siblingDiscountPercent = BigDecimal("10")
        edition.educatorDiscountPercent = BigDecimal("15")

        val booking = book(days = july(6, 7, 8), sibling = true, educator = true).confirmed!!

        assertEquals(0, BigDecimal("76.50").compareTo(booking.totalAmount)) // 90 less 15%, not 25%
        assertEquals(pt.adcca.model.EducatorClaimStatus.CONFIRMED, booking.educatorClaimStatus) // the admin's answer
    }

    @Test
    fun `a parent's educator answer waits for the admin, who can turn it down`() {
        edition.educatorDiscountPercent = BigDecimal("15")
        val today = LocalDate.now()
        edition.startDate = today.plusDays(30)
        edition.endDate = today.plusDays(40)
        // An open day of the edition: a plain weekday can be a holiday (1 Jan, 25 Dec...).
        val day = FeriasCalendar.openDays(edition).first()

        val booking = book(days = listOf(day), educator = true, fromPublicForm = true).confirmed!!

        assertEquals(pt.adcca.model.EducatorClaimStatus.PENDING, booking.educatorClaimStatus)
        assertEquals(listOf(booking), siblings.pendingEducatorClaims())

        siblings.rejectEducator(booking.id!!)

        assertFalse(booking.educatorDiscount)
        assertEquals(0, BigDecimal("30.00").compareTo(booking.totalAmount))
    }

    @Test
    fun `turning a claim down emails why, and only when the price changes`() {
        edition.siblingDiscountPercent = BigDecimal("10")
        edition.educatorDiscountPercent = BigDecimal("10")
        val joao = book(days = july(6), sibling = true).confirmed!!
        org.mockito.Mockito.clearInvocations(eventPublisher)

        siblings.reject(joao.id!!)

        verify(eventPublisher).publishEvent(FeriasBookingChangedEvent(listOf(joao.id!!), FeriasChange.SIBLING_REJECTED))

        val rita = book(name = "Rita", nif = "222222222", days = july(7), sibling = true, educator = true).confirmed!!
        org.mockito.Mockito.clearInvocations(eventPublisher)

        // The sibling discount is as big: the family pays the same, so no email.
        siblings.rejectEducator(rita.id!!)

        verify(eventPublisher, never()).publishEvent(any<FeriasBookingChangedEvent>())
    }
}
