package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.Parent
import pt.adcca.model.ParentCredit
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ParentCreditRepository
import pt.adcca.repository.ParentRepository
import java.math.BigDecimal
import java.time.Instant
import java.util.Optional
import java.util.UUID

@ExtendWith(MockitoExtension::class)
class ParentCreditServiceTest {

    @InjectMocks
    private lateinit var service: ParentCreditService

    @Mock
    private lateinit var parentCreditRepository: ParentCreditRepository

    @Mock
    private lateinit var parentRepository: ParentRepository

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
        assertEquals(invoice, credit.appliedInvoice)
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
}
