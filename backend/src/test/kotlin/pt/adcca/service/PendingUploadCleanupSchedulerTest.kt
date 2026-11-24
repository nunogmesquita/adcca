package pt.adcca.service

import java.time.Instant
import org.junit.jupiter.api.Test
import org.mockito.kotlin.doThrow
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.model.Document
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.repository.DocumentRepository

class PendingUploadCleanupSchedulerTest {

    private val documents = mock<DocumentRepository>()
    private val storage = mock<StorageService>()
    private val scheduler = PendingUploadCleanupScheduler(documents, storage)

    @Test
    fun `removes abandoned uploads and their files, even when the file never arrived`() {
        val cutoff = Instant.parse("2026-11-24T00:00:00Z")
        val arrived = mock<Document>().also { whenever(it.s3Key).thenReturn("documents/a") }
        val missing = mock<Document>().also { whenever(it.s3Key).thenReturn("documents/b") }
        whenever(documents.findByStatusAndCreatedAtBefore(DocumentStatus.PENDING, cutoff)).thenReturn(listOf(arrived, missing))
        doThrow(RuntimeException("NoSuchKey")).whenever(storage).deleteObject("documents/b")

        scheduler.purgeOlderThan(cutoff)

        verify(storage).deleteObject("documents/a")
        verify(documents).deleteAll(listOf(arrived, missing))
    }
}
