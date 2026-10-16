package pt.adcca.service

import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.whenever
import pt.adcca.model.Coach
import pt.adcca.model.CoachKind
import pt.adcca.repository.CoachRepository

@ExtendWith(MockitoExtension::class)
class LicenseExpiryServiceTest {

    @Mock
    private lateinit var coachRepository: CoachRepository

    @InjectMocks
    private lateinit var service: LicenseExpiryService

    private val today = LocalDate.of(2026, 10, 16)

    private fun coach(name: String, validUntil: LocalDate) =
        Coach(name = name, licenseValidUntil = validUntil)

    @Test
    fun `asks for licences ending within 30 days and labels expired and expiring ones`() {
        val expired = coach("Antiga", LocalDate.of(2026, 9, 1))
        val today30 = coach("Quase", LocalDate.of(2026, 11, 15))
        val endsToday = coach("Hoje", today)
        whenever(
            coachRepository.findByActiveTrueAndKindAndLicenseValidUntilLessThanEqualOrderByLicenseValidUntil(
                CoachKind.COACH,
                LocalDate.of(2026, 11, 15),
            ),
        ).thenReturn(listOf(expired, endsToday, today30))

        val result = service.findExpiring(today)

        assertEquals(
            listOf(
                "Antiga" to LicenseExpiryStatus.EXPIRED,
                "Hoje" to LicenseExpiryStatus.EXPIRING,
                "Quase" to LicenseExpiryStatus.EXPIRING,
            ),
            result.map { it.coach.name to it.status },
        )
    }

    @Test
    fun `a licence valid through today has not expired yet`() {
        assertEquals(LicenseExpiryStatus.EXPIRING, LicenseExpiryService.statusOf(today, today))
        assertEquals(LicenseExpiryStatus.EXPIRED, LicenseExpiryService.statusOf(today.minusDays(1), today))
    }
}
