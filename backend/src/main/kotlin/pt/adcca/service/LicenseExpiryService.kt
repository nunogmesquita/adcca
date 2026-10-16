package pt.adcca.service

import java.time.LocalDate
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.BusinessTime
import pt.adcca.model.Coach
import pt.adcca.model.CoachKind
import pt.adcca.repository.CoachRepository

enum class LicenseExpiryStatus { EXPIRED, EXPIRING }

/** The two licences a coach can hold. */
enum class LicenseType { TPTD, UEFA }

/** One licence of one coach that has run out or will soon. A coach with both may appear twice. */
data class LicenseExpiry(
    val coach: Coach,
    val type: LicenseType,
    val validUntil: LocalDate,
    val status: LicenseExpiryStatus,
)

/** Coaches whose TPTD or UEFA licence has run out or will within a month. */
@Service
class LicenseExpiryService(private val coachRepository: CoachRepository) {

    /** Expired first, then soonest. Only active coaches, and only licences that have a date. */
    @Transactional(readOnly = true)
    fun findExpiring(today: LocalDate = LocalDate.now(BusinessTime.ZONE_ID)): List<LicenseExpiry> {
        val limit = today.plusDays(WARNING_DAYS)
        return coachRepository.findWithLicenceEndingBy(CoachKind.COACH, limit)
            .flatMap { coach ->
                listOf(LicenseType.TPTD to coach.tptdValidUntil, LicenseType.UEFA to coach.uefaValidUntil)
                    .mapNotNull { (type, validUntil) ->
                        validUntil?.takeIf { !it.isAfter(limit) }
                            ?.let { LicenseExpiry(coach, type, it, statusOf(it, today)) }
                    }
            }
            .sortedWith(compareBy<LicenseExpiry> { it.status.ordinal }.thenBy { it.validUntil })
    }

    companion object {
        const val WARNING_DAYS = 30L

        fun statusOf(validUntil: LocalDate, today: LocalDate): LicenseExpiryStatus =
            if (validUntil.isBefore(today)) LicenseExpiryStatus.EXPIRED else LicenseExpiryStatus.EXPIRING
    }
}
