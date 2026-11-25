package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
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
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
import pt.adcca.model.CreditAllocation
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.Parent
import pt.adcca.model.ParentCredit
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.CreditAllocationRepository
import pt.adcca.repository.ParentCreditRepository
import pt.adcca.repository.ParentRepository

@ExtendWith(MockitoExtension::class)
class ParentCreditServiceTest {

    @InjectMocks
    private lateinit var service: ParentCreditService

    @Mock
    private lateinit var parentCreditRepository: ParentCreditRepository

    @Mock
    private lateinit var parentRepository: ParentRepository

    @Mock
    private lateinit var allocationRepository: CreditAllocationRepository

    private fun createParent(): Parent {
        val parent = Parent(
            name = "Maria Silva",
            email = "maria@example.com",
            relation = ParentRelation.MAE,
        )
        parent.id = UUID.randomUUID()
        parent.createdAt = Instant.now()
        parent.updatedAt = Instant.now()
        return parent
    }

    private fun createCredit(parent: Parent, amount: BigDecimal, remaining: BigDecimal): ParentCredit {
        val credit = ParentCredit(
            parent = parent,
            amount = amount,
            remaining = remaining,
            reason = "Test credit",
        )
        credit.id = UUID.randomUUID()
        credit.createdAt = Instant.now()
        return credit
    }

    private fun createInvoice(parent: Parent): Invoice {
        val invoice = Invoice(
            parent = parent,
            referenceMonth = "2026-10",
            grossAmount = BigDecimal("50.00"),
            netAmount = BigDecimal("50.00"),
            status = InvoiceStatus.DRAFT,
        )
        invoice.id = UUID.randomUUID()
        invoice.createdAt = Instant.now()
        invoice.updatedAt = Instant.now()
        return invoice
    }

    @Test
    fun `addCredit saves credit with full remaining`() {
        val parent = createParent()
        whenever(parentRepository.findById(parent.id!!)).thenReturn(Optional.of(parent))
        whenever(parentCreditRepository.save(any<ParentCredit>())).thenAnswer { it.arguments[0] }

        val result = service.addCredit(parent.id!!, BigDecimal("20.00"), "Pagou a mais")

        assertEquals(BigDecimal("20.00"), result.amount)
        assertEquals(BigDecimal("20.00"), result.remaining)
        assertEquals("Pagou a mais", result.reason)
        assertEquals(parent, result.parent)
    }

    @Test
    fun `addCredit throws when parent not found`() {
        val unknownId = UUID.randomUUID()
        whenever(parentRepository.findById(unknownId)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.addCredit(unknownId, BigDecimal("10.00"), "Reason")
        }
    }

    @Test
    fun `addCredit throws when amount is zero`() {
        val parent = createParent()
        whenever(parentRepository.findById(parent.id!!)).thenReturn(Optional.of(parent))

        assertThrows(BadRequestException::class.java) {
            service.addCredit(parent.id!!, BigDecimal.ZERO, "Invalid")
        }
    }

    @Test
    fun `addCredit throws when amount is negative`() {
        val parent = createParent()
        whenever(parentRepository.findById(parent.id!!)).thenReturn(Optional.of(parent))

        assertThrows(BadRequestException::class.java) {
            service.addCredit(parent.id!!, BigDecimal("-5.00"), "Invalid")
        }
    }

    @Test
    fun `getAvailableBalance delegates to repository`() {
        val parentId = UUID.randomUUID()
        whenever(parentCreditRepository.getAvailableBalance(parentId)).thenReturn(BigDecimal("25.00"))

        val balance = service.getAvailableBalance(parentId)

        assertEquals(BigDecimal("25.00"), balance)
    }

    @Test
    fun `applyToInvoice deducts from single credit fully`() {
        val parent = createParent()
        val invoice = createInvoice(parent)
        val credit = createCredit(parent, BigDecimal("20.00"), BigDecimal("20.00"))

        whenever(parentCreditRepository.findByParentIdAndRemainingGreaterThan(parent.id!!, BigDecimal.ZERO))
            .thenReturn(listOf(credit))
        whenever(parentCreditRepository.save(any<ParentCredit>())).thenAnswer { it.arguments[0] }

        val deducted = service.applyToInvoice(parent.id!!, invoice, BigDecimal("15.00"))

        assertEquals(0, BigDecimal("15.00").compareTo(deducted))
        assertEquals(0, BigDecimal("5.00").compareTo(credit.remaining))
        verify(allocationRepository).save(org.mockito.kotlin.argThat<CreditAllocation> { this.invoice === invoice })
    }

    @Test
    fun `applyToInvoice deducts from multiple credits FIFO`() {
        val parent = createParent()
        val invoice = createInvoice(parent)
        val credit1 = createCredit(parent, BigDecimal("10.00"), BigDecimal("10.00"))
        credit1.createdAt = Instant.parse("2026-09-01T00:00:00Z")
        val credit2 = createCredit(parent, BigDecimal("20.00"), BigDecimal("20.00"))
        credit2.createdAt = Instant.parse("2026-10-01T00:00:00Z")

        whenever(parentCreditRepository.findByParentIdAndRemainingGreaterThan(parent.id!!, BigDecimal.ZERO))
            .thenReturn(listOf(credit1, credit2))
        whenever(parentCreditRepository.save(any<ParentCredit>())).thenAnswer { it.arguments[0] }

        val deducted = service.applyToInvoice(parent.id!!, invoice, BigDecimal("15.00"))

        assertEquals(0, BigDecimal("15.00").compareTo(deducted))
        assertEquals(0, BigDecimal.ZERO.compareTo(credit1.remaining))
        assertEquals(0, BigDecimal("15.00").compareTo(credit2.remaining))
    }

    @Test
    fun `applyToInvoice returns zero when no credits available`() {
        val parent = createParent()
        val invoice = createInvoice(parent)

        whenever(parentCreditRepository.findByParentIdAndRemainingGreaterThan(parent.id!!, BigDecimal.ZERO))
            .thenReturn(emptyList())

        val deducted = service.applyToInvoice(parent.id!!, invoice, BigDecimal("30.00"))

        assertEquals(0, BigDecimal.ZERO.compareTo(deducted))
        verify(parentCreditRepository, never()).save(any<ParentCredit>())
    }

    @Test
    fun `applyToInvoice caps deduction at available balance`() {
        val parent = createParent()
        val invoice = createInvoice(parent)
        val credit = createCredit(parent, BigDecimal("10.00"), BigDecimal("10.00"))

        whenever(parentCreditRepository.findByParentIdAndRemainingGreaterThan(parent.id!!, BigDecimal.ZERO))
            .thenReturn(listOf(credit))
        whenever(parentCreditRepository.save(any<ParentCredit>())).thenAnswer { it.arguments[0] }

        val deducted = service.applyToInvoice(parent.id!!, invoice, BigDecimal("50.00"))

        assertEquals(0, BigDecimal("10.00").compareTo(deducted))
        assertEquals(0, BigDecimal.ZERO.compareTo(credit.remaining))
    }

    @Test
    fun `listByParent delegates to repository`() {
        val parentId = UUID.randomUUID()
        val credits = listOf(createCredit(createParent(), BigDecimal("10.00"), BigDecimal("5.00")))
        whenever(parentCreditRepository.findByParentId(parentId)).thenReturn(credits)

        val result = service.listByParent(parentId)

        assertEquals(1, result.size)
    }

    @Test
    fun `applyToInvoice records how much of each credit paid the invoice`() {
        val parent = createParent()
        val invoice = createInvoice(parent)
        val older = createCredit(parent, BigDecimal("10.00"), BigDecimal("10.00")).also { it.createdAt = Instant.EPOCH }
        val newer = createCredit(parent, BigDecimal("20.00"), BigDecimal("20.00"))
        whenever(parentCreditRepository.findByParentIdAndRemainingGreaterThan(parent.id!!, BigDecimal.ZERO))
            .thenReturn(listOf(newer, older))

        service.applyToInvoice(parent.id!!, invoice, BigDecimal("15.00"))

        val saved = argumentCaptor<CreditAllocation>()
        verify(allocationRepository, org.mockito.kotlin.times(2)).save(saved.capture())
        assertEquals(listOf(older, newer), saved.allValues.map { it.credit })
        assertEquals(listOf(BigDecimal("10.00"), BigDecimal("5.00")), saved.allValues.map { it.amount })
    }

    @Test
    fun `restoreForInvoice gives back exactly what that invoice used, not the whole credit`() {
        val parent = createParent()
        val october = createInvoice(parent)
        // 100 credit: 60 paid October, 30 paid another invoice, 10 left.
        val credit = createCredit(parent, BigDecimal("100.00"), BigDecimal("10.00"))
        val allocation = CreditAllocation(credit = credit, invoice = october, amount = BigDecimal("60.00"))
        whenever(allocationRepository.findByInvoiceIdOrderByCreatedAtDesc(october.id!!)).thenReturn(listOf(allocation))

        val restored = service.restoreForInvoice(october)

        assertEquals(0, BigDecimal("60.00").compareTo(restored))
        assertEquals(0, BigDecimal("70.00").compareTo(credit.remaining))
        verify(allocationRepository).delete(allocation)
    }

    @Test
    fun `releaseFromInvoice shrinks the allocation and only creates credit for what it does not cover`() {
        val parent = createParent()
        val invoice = createInvoice(parent)
        val credit = createCredit(parent, BigDecimal("50.00"), BigDecimal.ZERO)
        val allocation = CreditAllocation(credit = credit, invoice = invoice, amount = BigDecimal("50.00"))
        whenever(allocationRepository.findByInvoiceIdOrderByCreatedAtDesc(invoice.id!!)).thenReturn(listOf(allocation))
        whenever(allocationRepository.save(any<CreditAllocation>())).thenAnswer { it.arguments[0] }
        whenever(parentCreditRepository.save(any<ParentCredit>())).thenAnswer { it.arguments[0] }

        service.releaseFromInvoice(invoice, BigDecimal("20.00"), "ajuste")

        assertEquals(0, BigDecimal("20.00").compareTo(credit.remaining))
        assertEquals(0, BigDecimal("30.00").compareTo(allocation.amount))
        verify(parentRepository, never()).findById(any())
    }
}
