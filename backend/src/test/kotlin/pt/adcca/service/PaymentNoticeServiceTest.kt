package pt.adcca.service

import java.math.BigDecimal
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.eq
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation

class PaymentNoticeServiceTest {

    private val noteNumbers: PaymentNoteNumberService = mock()
    private val instrumentService: PaymentInstrumentService = mock()
    private val pdfService: PaymentNotePdfService = mock()
    private val emailService: EmailService = mock()
    private val service = PaymentNoticeService(noteNumbers, instrumentService, pdfService, emailService)

    private val invoice = Invoice(
        parent = Parent(name = "Maria", email = "m@t.com", relation = ParentRelation.MAE),
        referenceMonth = "2026-11",
        grossAmount = BigDecimal("50.00"),
        netAmount = BigDecimal("50.00"),
        status = InvoiceStatus.SENT,
    )
    private val instruments = PaymentInstruments(null, null)

    private fun givenNoteAndInstruments() {
        whenever(noteNumbers.assign(invoice)).thenReturn("2026/7")
        whenever(instrumentService.ensureLivePair(invoice)).thenReturn(instruments)
    }

    @Test
    fun `the payment email carries the note number, the instruments and the PDF`() {
        givenNoteAndInstruments()
        whenever(pdfService.generate(invoice, instruments)).thenReturn(byteArrayOf(1, 2))

        service.sendPaymentEmail(invoice)

        val notice = argumentCaptor<PaymentNotice>()
        verify(emailService).sendPaymentEmail(eq(invoice), eq(invoice.parent), notice.capture())
        assertEquals("2026/7", notice.firstValue.noteNumber)
        assertEquals(instruments, notice.firstValue.instruments)
        assertTrue(notice.firstValue.pdf!!.contentEquals(byteArrayOf(1, 2)))
    }

    @Test
    fun `the email still goes out when the PDF cannot be produced`() {
        givenNoteAndInstruments()
        whenever(pdfService.generate(any(), any())).thenThrow(IllegalStateException("render failed"))

        service.sendPaymentEmail(invoice)

        val notice = argumentCaptor<PaymentNotice>()
        verify(emailService).sendPaymentEmail(eq(invoice), eq(invoice.parent), notice.capture())
        assertNull(notice.firstValue.pdf)
        assertEquals("2026/7", notice.firstValue.noteNumber)
    }

    @Test
    fun `a reminder returns whether it was dispatched`() {
        givenNoteAndInstruments()
        whenever(emailService.sendPaymentReminder(eq(invoice), eq(invoice.parent), any())).thenReturn(true)

        assertTrue(service.sendReminder(invoice))
    }
}
