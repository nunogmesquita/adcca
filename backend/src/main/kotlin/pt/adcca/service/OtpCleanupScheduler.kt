package pt.adcca.service

import net.javacrumbs.shedlock.spring.annotation.SchedulerLock
import org.slf4j.LoggerFactory
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import pt.adcca.repository.OtpChallengeRepository
import java.time.Instant

/** Hourly purge of expired OTP challenges so the table does not accumulate stale rows. */
@Component
class OtpCleanupScheduler(
    private val otpChallengeRepository: OtpChallengeRepository,
) {

    private val log = LoggerFactory.getLogger(OtpCleanupScheduler::class.java)

    @Scheduled(cron = "0 0 * * * *")
    @SchedulerLock(name = "otpChallengeCleanup", lockAtLeastFor = "1m", lockAtMostFor = "5m")
    @Transactional
    fun purgeExpired() {
        val deleted = otpChallengeRepository.deleteExpired(Instant.now())
        if (deleted > 0) {
            log.info("Purged {} expired OTP challenges", deleted)
        }
    }
}
