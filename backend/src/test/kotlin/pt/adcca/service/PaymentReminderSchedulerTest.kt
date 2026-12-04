package pt.adcca.service

import java.time.LocalDate
import org.junit.jupiter.api.Test
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.TestClock

class PaymentReminderSchedulerTest {

    private val reminderService: PaymentReminderService = mock()
    private val scheduler = PaymentReminderScheduler(reminderService, TestClock())

    @Test
    fun `runs the sweep on any day of the month`() {
        listOf(LocalDate.of(2026, 11, 3), LocalDate.of(2026, 11, 20), LocalDate.of(2026, 12, 31)).forEach {
            whenever(reminderService.runDailySweep(it)).thenReturn(ReminderResult(sent = 1, skipped = 0, failed = 0))

            scheduler.runForDate(it)

            verify(reminderService).runDailySweep(it)
        }
    }
}
