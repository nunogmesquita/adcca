package pt.adcca.service

import ch.qos.logback.classic.Logger
import ch.qos.logback.classic.spi.ILoggingEvent
import ch.qos.logback.core.read.ListAppender
import java.util.UUID
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.mockito.kotlin.doReturn
import org.mockito.kotlin.mock
import org.slf4j.LoggerFactory
import pt.adcca.model.Document
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.DocumentRepository
import pt.adcca.repository.InvoiceRepository

/** The rules on invoice files are in PaymentAttachmentIT; this is the trace each change leaves in the logs. */
class PaymentAttachmentServiceTest {

    private val logger = LoggerFactory.getLogger(PaymentAttachmentService::class.java) as Logger
    private val appender = ListAppender<ILoggingEvent>().apply { start() }.also { logger.addAppender(it) }

    private val invoiceId = UUID.randomUUID()
    private val documentId = UUID.randomUUID()
    private val file = Document(
        entityType = EntityType.INVOICE,
        entityId = invoiceId,
        docType = DocumentType.INVOICE_DOCUMENT,
        fileName = "fatura.pdf",
        contentType = "application/pdf",
        s3Key = "invoices/fatura.pdf",
    )
    private val documents = mock<DocumentService> {
        on { requireOwned(documentId, EntityType.INVOICE, invoiceId, DocumentType.INVOICE_DOCUMENT) } doReturn file
    }
    private val rows = mock<DocumentRepository> {
        on { findByEntityTypeAndEntityId(EntityType.INVOICE, invoiceId) } doReturn listOf(file)
    }
    private val invoices = mock<InvoiceRepository> { on { existsById(invoiceId) } doReturn true }
    private val service = PaymentAttachmentService(documents, rows, mock(), mock(), mock(), invoices)

    @AfterEach
    fun detach() {
        logger.detachAppender(appender)
    }

    @Test
    fun `removing a file logs who removed which one, in the text and as fields`() {
        service.delete(EntityType.INVOICE, invoiceId, documentId)

        val line = appender.list.single()
        assertEquals(
            "Invoice file removed attachment_event=REMOVED attachment_owner=INVOICE:$invoiceId " +
                "attachment_file=fatura.pdf attachment_actor=system",
            line.formattedMessage,
        )
        assertEquals(
            mapOf(
                "attachment_event" to "REMOVED",
                "attachment_owner" to "INVOICE:$invoiceId",
                "attachment_file" to "fatura.pdf",
                "attachment_actor" to "system",
            ),
            line.keyValuePairs.associate { it.key to it.value },
        )
    }

    @Test
    fun `removing the files of a deleted invoice logs one line without a file name`() {
        service.deleteAllFor(EntityType.INVOICE, invoiceId)

        assertEquals(
            "Invoice files removed with their owner attachment_event=REMOVED_WITH_OWNER " +
                "attachment_owner=INVOICE:$invoiceId attachment_actor=system",
            appender.list.single().formattedMessage,
        )
    }
}
