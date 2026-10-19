package pt.adcca.service

import java.math.BigDecimal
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
import org.mockito.kotlin.eq
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.error.BadRequestException
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.InvoiceRepository

@ExtendWith(MockitoExtension::class)
class InvoiceCancellationServiceTest {

    @InjectMocks
    private lateinit var service: InvoiceCancellationService

    @Mock
    private lateinit var invoiceRepository: InvoiceRepository

    @Mock
    private lateinit var parentCreditService: ParentCreditService

    @Mock
    private lateinit var emailService: EmailService

    @Mock
    private lateinit var paymentInstrumentService: PaymentInstrumentService

    private fun invoice(status: InvoiceStatus): Invoice {
        val parent = Parent(name = "Ana", email = "ana@example.com", relation = ParentRelation.MAE)
        val inv = Invoice(
            parent = parent,
            referenceMonth = "2026-02",
            grossAmount = BigDecimal("40.00"),
            netAmount = BigDecimal("40.00"),
            status = status,
        )
        inv.id = UUID.randomUUID()
        return inv
    }

    @Test
    fun `cancel transitions a SENT invoice to CANCELLED, restores credit and notifies`() {
        val inv = invoice(InvoiceStatus.SENT)
        whenever(invoiceRepository.findById(eq(inv.id!!))).thenReturn(Optional.of(inv))
        whenever(parentCreditService.restoreForInvoice(inv)).thenReturn(BigDecimal("10.00"))

        val result = service.cancel(inv.id!!)

        verify(paymentInstrumentService).supersedePending(inv)
        assertEquals(InvoiceStatus.CANCELLED, result.status)
        verify(parentCreditService).restoreForInvoice(inv)
        verify(invoiceRepository).save(inv)
        verify(emailService).sendInvoiceCancelled(inv, inv.parent)
    }

    @Test
    fun `cancel rejects a PAID invoice`() {
        val inv = invoice(InvoiceStatus.PAID)
        whenever(invoiceRepository.findById(eq(inv.id!!))).thenReturn(Optional.of(inv))

        assertThrows(BadRequestException::class.java) { service.cancel(inv.id!!) }

        assertEquals(InvoiceStatus.PAID, inv.status)
        verify(parentCreditService, never()).restoreForInvoice(any())
        verify(emailService, never()).sendInvoiceCancelled(any(), any())
    }

    @Test
    fun `cancel rejects an already-cancelled invoice`() {
        val inv = invoice(InvoiceStatus.CANCELLED)
        whenever(invoiceRepository.findById(eq(inv.id!!))).thenReturn(Optional.of(inv))

        assertThrows(BadRequestException::class.java) { service.cancel(inv.id!!) }
        verify(emailService, never()).sendInvoiceCancelled(any(), any())
    }

    @Test
    fun `cancel throws when invoice is missing`() {
        val id = UUID.randomUUID()
        whenever(invoiceRepository.findById(eq(id))).thenReturn(Optional.empty())

        assertThrows(pt.adcca.error.NotFoundException::class.java) { service.cancel(id) }
    }
}
