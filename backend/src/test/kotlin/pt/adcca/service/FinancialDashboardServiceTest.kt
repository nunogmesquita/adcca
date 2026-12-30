package pt.adcca.service

import java.math.BigDecimal
import java.time.Clock
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.Spy
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.whenever
import pt.adcca.TestClock
import pt.adcca.model.InvoiceStatus
import pt.adcca.repository.FeeSuspensionRepository
import pt.adcca.repository.InvoiceLineItemRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentCreditRepository

@ExtendWith(MockitoExtension::class)
class FinancialDashboardServiceTest {

    @Spy
    private var clock: Clock = TestClock()

    @InjectMocks
    private lateinit var service: FinancialDashboardService

    @Mock
    private lateinit var invoiceRepository: InvoiceRepository
    @Mock
    private lateinit var invoiceLineItemRepository: InvoiceLineItemRepository
    @Mock
    private lateinit var feeSuspensionRepository: FeeSuspensionRepository
    @Mock
    private lateinit var parentCreditRepository: ParentCreditRepository

    @Test
    fun `getDashboard returns payment rate counts`() {
        whenever(invoiceRepository.countByStatus(InvoiceStatus.PAID)).thenReturn(10L)
        whenever(invoiceRepository.countByStatus(InvoiceStatus.OVERDUE)).thenReturn(3L)
        whenever(invoiceRepository.countByStatus(InvoiceStatus.SENT)).thenReturn(5L)
        whenever(invoiceRepository.findByStatusAndReferenceMonth(any(), any())).thenReturn(emptyList())
        whenever(invoiceRepository.findByStatus(InvoiceStatus.SENT)).thenReturn(emptyList())
        whenever(invoiceRepository.findByStatus(InvoiceStatus.OVERDUE)).thenReturn(emptyList())
        whenever(invoiceRepository.getDebtPerParent()).thenReturn(emptyList())
        whenever(invoiceLineItemRepository.getRevenuePerSport()).thenReturn(emptyList())
        whenever(feeSuspensionRepository.countSuspendedAthletes(any<LocalDate>())).thenReturn(0L)
        whenever(parentCreditRepository.getTotalOutstandingBalance()).thenReturn(BigDecimal.ZERO)

        val result = service.getDashboard()

        assertEquals(10, result.paymentRate.paid)
        assertEquals(3, result.paymentRate.overdue)
        assertEquals(5, result.paymentRate.pending)
        assertEquals(18, result.paymentRate.total)
    }

    @Test
    fun `getDashboard returns revenue per sport`() {
        val sportData = listOf(
            arrayOf<Any>("Futsal", BigDecimal("300.00")),
            arrayOf<Any>("Voleibol", BigDecimal("150.00")),
        )

        whenever(invoiceRepository.countByStatus(any())).thenReturn(0L)
        whenever(invoiceRepository.findByStatusAndReferenceMonth(any(), any())).thenReturn(emptyList())
        whenever(invoiceRepository.findByStatus(any())).thenReturn(emptyList())
        whenever(invoiceRepository.getDebtPerParent()).thenReturn(emptyList())
        whenever(invoiceLineItemRepository.getRevenuePerSport()).thenReturn(sportData)
        whenever(feeSuspensionRepository.countSuspendedAthletes(any<LocalDate>())).thenReturn(0L)
        whenever(parentCreditRepository.getTotalOutstandingBalance()).thenReturn(BigDecimal.ZERO)

        val result = service.getDashboard()

        assertEquals(2, result.revenuePerSport.size)
        assertEquals("Futsal", result.revenuePerSport[0].sport)
    }
}
