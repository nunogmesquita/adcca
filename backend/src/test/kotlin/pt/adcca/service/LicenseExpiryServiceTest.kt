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
    private val limit = LocalDate.of(2026, 11, 15)

    private fun coach(name: String, tptd: LocalDate? = null, uefa: LocalDate? = null) =
        Coach(name = name).apply {
            tptdValidUntil = tptd
            uefaValidUntil = uefa
        }

    private fun found(vararg coaches: Coach) {
        whenever(coachRepository.findWithLicenceEndingBy(CoachKind.COACH, limit)).thenReturn(coaches.toList())
    }

    private fun summary(result: List<LicenseExpiry>) =
        result.map { Triple(it.coach.name, it.type, it.status) }

    @Test
    fun `asks for licences ending within 30 days and labels expired and expiring ones`() {
        found(
            coach("Antiga", tptd = LocalDate.of(2026, 9, 1)),
            coach("Hoje", uefa = today),
            coach("Quase", tptd = LocalDate.of(2026, 11, 15)),
        )

        assertEquals(
            listOf(
                Triple("Antiga", LicenseType.TPTD, LicenseExpiryStatus.EXPIRED),
                Triple("Hoje", LicenseType.UEFA, LicenseExpiryStatus.EXPIRING),
                Triple("Quase", LicenseType.TPTD, LicenseExpiryStatus.EXPIRING),
            ),
            summary(service.findExpiring(today)),
        )
    }

    @Test
    fun `a coach with both licences expiring appears once for each`() {
        found(coach("Ambas", tptd = LocalDate.of(2026, 10, 20), uefa = LocalDate.of(2026, 9, 1)))

        assertEquals(
            listOf(
                Triple("Ambas", LicenseType.UEFA, LicenseExpiryStatus.EXPIRED),
                Triple("Ambas", LicenseType.TPTD, LicenseExpiryStatus.EXPIRING),
            ),
            summary(service.findExpiring(today)),
        )
    }

    @Test
    fun `only the licence that is running out is reported when the other is fine or missing`() {
        found(
            coach("Uma", tptd = LocalDate.of(2026, 10, 20), uefa = LocalDate.of(2030, 1, 1)),
            coach("Outra", tptd = null, uefa = LocalDate.of(2026, 10, 25)),
        )

        assertEquals(
            listOf(
                Triple("Uma", LicenseType.TPTD, LicenseExpiryStatus.EXPIRING),
                Triple("Outra", LicenseType.UEFA, LicenseExpiryStatus.EXPIRING),
            ),
            summary(service.findExpiring(today)),
        )
    }

    @Test
    fun `a licence valid through today has not expired yet`() {
        assertEquals(LicenseExpiryStatus.EXPIRING, LicenseExpiryService.statusOf(today, today))
        assertEquals(LicenseExpiryStatus.EXPIRED, LicenseExpiryService.statusOf(today.minusDays(1), today))
    }
}
