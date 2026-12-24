package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.anyOrNull
import org.mockito.kotlin.eq
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.config.IfthenpayProperties
import pt.adcca.error.BadRequestException
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation

class IfthenpayServiceTest {

    private val settlementService: PaymentSettlementService = mock()

    private fun service(enabled: Boolean = true) =
        IfthenpayService(IfthenpayProperties(enabled = enabled, antiPhishingKey = "the-key"), settlementService, mock())

    private val result = SettlementResult(
        Invoice(
            parent = Parent(name = "Maria", email = "m@t.com", relation = ParentRelation.MAE),
            referenceMonth = "2026-10",
            grossAmount = BigDecimal("50.00"),
            netAmount = BigDecimal("50.00"),
            status = InvoiceStatus.PAID,
        ).apply { id = UUID.randomUUID() },
        SettlementOutcome.PAID,
    )

    private fun call(
        service: IfthenpayService = service(),
        key: String = "the-key",
        amount: String = "50.00",
        datetime: String? = null,
    ) = service.processWebhook(key, "100001", amount, "req-1", datetime, "MB")

    @Test
    fun `rejects callbacks while the integration is disabled`() {
        assertThrows(BadRequestException::class.java) { call(service(enabled = false)) }
        verify(settlementService, never()).settle(any(), any(), anyOrNull(), anyOrNull())
    }

    @Test
    fun `rejects a wrong anti-phishing key`() {
        assertThrows(BadRequestException::class.java) { call(key = "other") }
        verify(settlementService, never()).settle(any(), any(), anyOrNull(), anyOrNull())
    }

    @Test
    fun `rejects an unparseable amount`() {
        assertThrows(BadRequestException::class.java) { call(amount = "not-a-number") }
    }

    @Test
    fun `passes the parsed payment to the settlement service`() {
        whenever(settlementService.settle(any(), any(), anyOrNull(), anyOrNull())).thenReturn(result)

        assertEquals(result, call(datetime = "16-10-2026 10:30:00"))

        // 10:30 Lisbon (UTC+1 in October summer time) is 09:30 UTC.
        verify(settlementService).settle(
            eq("100001"),
            eq(BigDecimal("50.00")),
            eq(Instant.parse("2026-10-16T09:30:00Z")),
            eq("req-1"),
        )
    }

    @Test
    fun `accepts a decimal comma and a missing or malformed date`() {
        whenever(settlementService.settle(any(), any(), anyOrNull(), anyOrNull())).thenReturn(result)

        call(amount = "43,5", datetime = "garbage")

        verify(settlementService).settle(eq("100001"), eq(BigDecimal("43.5")), eq(null), eq("req-1"))
    }

    @Test
    fun `a negative amount reaches the settlement service as a refund`() {
        whenever(settlementService.settle(any(), any(), anyOrNull(), anyOrNull())).thenReturn(result)

        call(amount = "-50.00")

        verify(settlementService).settle(eq("100001"), eq(BigDecimal("-50.00")), anyOrNull(), anyOrNull())
    }
}
