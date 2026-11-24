package pt.adcca.service

import java.time.Duration
import java.time.Instant
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock
import org.slf4j.LoggerFactory
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.BusinessTime
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.repository.DocumentRepository

/**
 * Nightly removal of uploads that were asked for and never confirmed (a page closed mid-upload, a
 * form abandoned), with their file if it reached storage. Only gallery uploads carry the PENDING tag
 * the bucket's own lifecycle rule acts on; this covers every other document, citizen cards included.
 */
@Component
class PendingUploadCleanupScheduler(
    private val documentRepository: DocumentRepository,
    private val storageService: StorageService,
) {

    private val log = LoggerFactory.getLogger(PendingUploadCleanupScheduler::class.java)

    @Scheduled(cron = "0 30 3 * * *", zone = BusinessTime.ZONE)
    @SchedulerLock(name = "pendingUploadCleanup", lockAtLeastFor = "1m", lockAtMostFor = "15m")
    @Transactional
    fun purgeAbandoned() {
        purgeOlderThan(Instant.now().minus(MAX_AGE))
    }

    fun purgeOlderThan(cutoff: Instant) {
        val abandoned = documentRepository.findByStatusAndCreatedAtBefore(DocumentStatus.PENDING, cutoff)
        abandoned.forEach { document ->
            try {
                storageService.deleteObject(document.s3Key)
            } catch (@Suppress("TooGenericExceptionCaught") e: RuntimeException) {
                // Never uploaded, or already gone: the row still goes.
                log.debug("No file to remove for pending document {}: {}", document.id, e.message)
            }
        }
        documentRepository.deleteAll(abandoned)
        if (abandoned.isNotEmpty()) log.info("Removed {} abandoned uploads", abandoned.size)
    }

    private companion object {
        val MAX_AGE: Duration = Duration.ofDays(1)
    }
}
