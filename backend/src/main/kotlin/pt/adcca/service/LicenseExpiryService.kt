package pt.adcca.service

import java.time.LocalDate
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.BusinessTime
import pt.adcca.model.Coach
import pt.adcca.model.CoachKind
import pt.adcca.repository.CoachRepository

enum class LicenseExpiryStatus { EXPIRED, EXPIRING }

data class LicenseExpiry(val coach: Coach, val status: LicenseExpiryStatus)

/** Coaches whose coaching licence has run out or will within a month. */
@Service
class LicenseExpiryService(private val coachRepository: CoachRepository) {

    /** Expired first, then soonest. Only active coaches who have a licence date. */
    @Transactional(readOnly = true)
    fun findExpiring(today: LocalDate = LocalDate.now(BusinessTime.ZONE_ID)): List<LicenseExpiry> =
        coachRepository
            .findByActiveTrueAndKindAndLicenseValidUntilLessThanEqualOrderByLicenseValidUntil(
                CoachKind.COACH,
                today.plusDays(WARNING_DAYS),
            )
            .map { LicenseExpiry(it, statusOf(it.licenseValidUntil!!, today)) }

    companion object {
        const val WARNING_DAYS = 30L

        fun statusOf(validUntil: LocalDate, today: LocalDate): LicenseExpiryStatus =
            if (validUntil.isBefore(today)) LicenseExpiryStatus.EXPIRED else LicenseExpiryStatus.EXPIRING
    }
}
