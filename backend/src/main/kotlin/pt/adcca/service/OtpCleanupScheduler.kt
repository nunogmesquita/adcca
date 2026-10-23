package pt.adcca.service

import java.time.Instant
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock
import org.slf4j.LoggerFactory
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.BusinessTime
import pt.adcca.repository.OtpChallengeRepository

/** Hourly purge of expired OTP challenges and stale failure counts so the tables do not accumulate rows. */
@Component
class OtpCleanupScheduler(
    private val otpChallengeRepository: OtpChallengeRepository,
    private val otpLockout: OtpLockout,
) {

    private val log = LoggerFactory.getLogger(OtpCleanupScheduler::class.java)

    @Scheduled(cron = "0 0 * * * *", zone = BusinessTime.ZONE)
    @SchedulerLock(name = "otpChallengeCleanup", lockAtLeastFor = "1m", lockAtMostFor = "5m")
    @Transactional
    fun purgeExpired() {
        val deleted = otpChallengeRepository.deleteExpired(Instant.now())
        if (deleted > 0) {
            log.info("Purged {} expired OTP challenges", deleted)
        }
        otpLockout.purgeStale()
        // Proves hourly that the JVM is alive, the scheduler thread runs and the database answers;
        // the CloudWatch alarm on this marker is how an outage nobody reported surfaces.
        log.info(HEARTBEAT_MARKER)
    }

    companion object {
        /** Stable token in the hourly liveness line; the metric filter in BackendStack matches it. */
        const val HEARTBEAT_MARKER = "HEARTBEAT"
    }
}
