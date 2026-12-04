package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import java.time.YearMonth
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.eq
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.TestClock
import pt.adcca.error.BadRequestException
import pt.adcca.model.ColoniasEdition
import pt.adcca.model.ColoniasEnrollment
import pt.adcca.model.ColoniasEnrollmentStatus
import pt.adcca.model.Invoice
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ColoniasEnrollmentRepository
import pt.adcca.repository.InvoiceLineItemRepository

/** The Colónias places whose billing failed, and billing one of them again. */
class ColoniasBillingGapsTest {

    private val enrollmentRepository: ColoniasEnrollmentRepository = mock()
    private val lineItems: InvoiceLineItemRepository = mock()
    private val catchUp: CampCatchUpBillingListener = mock()
    private val gaps = ColoniasBillingGaps(enrollmentRepository, lineItems, catchUp, TestClock())

    private val parent = Parent(name = "Maria", email = "m@t.com", relation = ParentRelation.MAE)
        .apply { id = UUID.randomUUID() }

    /** October's invoices have gone out (TestClock is 15 Oct 2026); November's have not. */
    private val billedMonth = "2026-10"
    private val openMonth = "2026-11"

    @BeforeEach
    fun months() {
        whenever(catchUp.monthAlreadyBilled(eq(YearMonth.parse(billedMonth)), eq(TestClock.TODAY))).thenReturn(true)
        whenever(catchUp.monthAlreadyBilled(eq(YearMonth.parse(openMonth)), eq(TestClock.TODAY))).thenReturn(false)
        whenever(lineItems.coloniasBilled()).thenReturn(emptyList())
        whenever(lineItems.coloniasInUnsentDraft()).thenReturn(emptyList())
        whenever(lineItems.unsentDraftForColonias(any())).thenReturn(emptyList())
    }

    private fun place(
        month: String = billedMonth,
        status: ColoniasEnrollmentStatus = ColoniasEnrollmentStatus.PENDING,
        waitlisted: Boolean = false,
    ) = ColoniasEnrollment(
        edition = mock<ColoniasEdition>(),
        parent = parent,
        childName = "Rui",
        childBirthDate = LocalDate.of(2016, 5, 1),
        amount = BigDecimal("130.00"),
        billingMonth = month,
        status = status,
        waitlisted = waitlisted,
    ).apply {
        id = UUID.randomUUID()
        whenever(enrollmentRepository.findById(id!!)).thenReturn(Optional.of(this))
    }

    @Test
    fun `a place on no invoice after its month's run is a gap`() {
        val gap = place()
        val sent = place().also { whenever(lineItems.coloniasBilled()).thenReturn(listOf(it.id!!)) }
        val notYetDue = place(month = openMonth)
        val cancelled = place(status = ColoniasEnrollmentStatus.CANCELLED)
        val waiting = place(waitlisted = true)
        whenever(enrollmentRepository.findAll()).thenReturn(listOf(gap, sent, notYetDue, cancelled, waiting))

        assertEquals(listOf(gap), gaps.gaps())
    }

    @Test
    fun `a place whose off-cycle invoice is stuck in draft is still a gap`() {
        val stuck = place()
        whenever(lineItems.coloniasBilled()).thenReturn(listOf(stuck.id!!))
        whenever(lineItems.coloniasInUnsentDraft()).thenReturn(listOf(stuck.id!!))
        whenever(enrollmentRepository.findAll()).thenReturn(listOf(stuck))

        assertEquals(listOf(stuck), gaps.gaps())
    }

    @Test
    fun `billing again makes and sends the place's own invoice`() {
        val gap = place()
        whenever(catchUp.bill(any())).thenReturn(mock<Invoice>())

        gaps.billAgain(gap.id!!)

        verify(catchUp).bill(CampEnrollmentConfirmedEvent(CampProgram.COLONIAS, gap.id!!, billedMonth))
        verify(catchUp, never()).deliver(any())
    }

    @Test
    fun `billing again sends the invoice already made instead of making a second one`() {
        val gap = place()
        val draft = UUID.randomUUID()
        whenever(lineItems.coloniasBilled()).thenReturn(listOf(gap.id!!))
        whenever(lineItems.coloniasInUnsentDraft()).thenReturn(listOf(gap.id!!))
        whenever(lineItems.unsentDraftForColonias(gap.id!!)).thenReturn(listOf(draft))

        gaps.billAgain(gap.id!!)

        verify(catchUp).deliver(draft)
        verify(catchUp, never()).bill(any())
    }

    @Test
    fun `a place that is not a gap is not billed again`() {
        val sent = place().also { whenever(lineItems.coloniasBilled()).thenReturn(listOf(it.id!!)) }
        listOf(
            sent,
            place(month = openMonth),
            place(status = ColoniasEnrollmentStatus.CANCELLED),
            place(waitlisted = true),
        ).forEach { notAGap ->
            assertThrows(BadRequestException::class.java) { gaps.billAgain(notAGap.id!!) }
        }
        val unknown = UUID.randomUUID()
        whenever(enrollmentRepository.findById(unknown)).thenReturn(Optional.empty())
        assertThrows(BadRequestException::class.java) { gaps.billAgain(unknown) }

        verify(catchUp, never()).bill(any())
        verify(catchUp, never()).deliver(any())
    }

    @Test
    fun `billing again fails when nothing could be billed`() {
        val gap = place()
        whenever(catchUp.bill(any())).thenReturn(null)

        assertThrows(BadRequestException::class.java) { gaps.billAgain(gap.id!!) }
    }
}
