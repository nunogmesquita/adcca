package pt.adcca.service

import java.time.Duration
import java.time.Instant
import java.util.UUID
import net.logstash.logback.argument.StructuredArguments.kv
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.support.TransactionSynchronization
import org.springframework.transaction.support.TransactionSynchronizationManager
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.StorageProperties
import pt.adcca.controller.dto.AttachmentUploadRequest
import pt.adcca.controller.dto.DocumentResponse
import pt.adcca.controller.dto.UploadUrlResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.DocumentRepository
import pt.adcca.repository.FinancialEntryRepository
import pt.adcca.repository.InvoiceRepository

/**
 * The invoice files (fatura, credit note, supplier bill) an admin attaches to a financial entry or to a
 * parent invoice, up to [MAX_PER_OWNER] each. Pure record keeping: an attachment never touches amounts,
 * statuses or what a parent receives, so it is allowed in every invoice status.
 */
@Service
class PaymentAttachmentService(
    private val documentService: DocumentService,
    private val documentRepository: DocumentRepository,
    private val storageService: StorageService,
    private val storageProperties: StorageProperties,
    private val entryRepository: FinancialEntryRepository,
    private val invoiceRepository: InvoiceRepository,
) {

    private val log = LoggerFactory.getLogger(PaymentAttachmentService::class.java)

    /** Counts toward the cap: confirmed files, plus uploads whose link has not expired yet. */
    @Transactional
    fun requestUpload(owner: EntityType, ownerId: UUID, request: AttachmentUploadRequest): UploadUrlResponse {
        requireOwner(owner, ownerId)
        if (countInUse(owner, ownerId) >= MAX_PER_OWNER) {
            throw BadRequestException(Messages.ATTACHMENT_LIMIT.format(MAX_PER_OWNER))
        }
        return documentService.requestUpload(
            entityType = owner,
            entityId = ownerId,
            docType = DocumentType.INVOICE_DOCUMENT,
            fileName = request.fileName,
            contentType = request.contentType,
            fileSize = request.fileSize,
        )
    }

    fun confirmUpload(owner: EntityType, ownerId: UUID, documentId: UUID): DocumentResponse {
        requireOwner(owner, ownerId)
        val document = documentService.requireOwned(documentId, owner, ownerId, DocumentType.INVOICE_DOCUMENT)
        val response = documentService.confirmUpload(documentId)
        log.info(
            "Invoice file attached {} {} {} {}",
            kv(EVENT, "ATTACHED"),
            kv(OWNER, "$owner:$ownerId"),
            kv(FILE, document.fileName),
            kv(ACTOR, actor()),
        )
        return response
    }

    fun list(owner: EntityType, ownerId: UUID): List<DocumentResponse> {
        requireOwner(owner, ownerId)
        return documentService.getDocuments(owner, ownerId)
            .filter { it.docType == DocumentType.INVOICE_DOCUMENT.name }
            .sortedBy { it.uploadedAt }
    }

    @Transactional
    fun delete(owner: EntityType, ownerId: UUID, documentId: UUID) {
        requireOwner(owner, ownerId)
        val document = documentService.requireOwned(documentId, owner, ownerId, DocumentType.INVOICE_DOCUMENT)
        documentService.deleteDocument(documentId)
        log.info(
            "Invoice file removed {} {} {} {}",
            kv(EVENT, "REMOVED"),
            kv(OWNER, "$owner:$ownerId"),
            kv(FILE, document.fileName),
            kv(ACTOR, actor()),
        )
    }

    /** Confirmed files per owner, with one query; owners without any are absent. */
    @Transactional(readOnly = true)
    fun counts(owner: EntityType, ownerIds: Collection<UUID>): Map<UUID, Int> {
        if (ownerIds.isEmpty()) return emptyMap()
        return documentRepository
            .countPerEntity(owner, DocumentType.INVOICE_DOCUMENT, DocumentStatus.ACTIVE, ownerIds)
            .associate { (id, count) -> id as UUID to (count as Long).toInt() }
    }

    /**
     * Drops every file of an owner that is being deleted. The rows go with the owner's transaction; the
     * stored objects follow once it commits, and one that cannot be removed is logged and left behind
     * (the bucket is versioned, so nothing is lost either way).
     */
    @Transactional
    fun deleteAllFor(owner: EntityType, ownerId: UUID) {
        val documents = documentRepository.findByEntityTypeAndEntityId(owner, ownerId)
            .filter { it.docType == DocumentType.INVOICE_DOCUMENT }
        if (documents.isEmpty()) return
        val keys = documents.filter { it.status == DocumentStatus.ACTIVE }.map { it.s3Key }
        documentRepository.deleteAll(documents)
        val removeObjects = {
            keys.forEach { key ->
                runCatching { storageService.deleteObject(key) }
                    .onFailure { log.warn("Could not remove stored invoice file {}", key, it) }
            }
        }
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(object : TransactionSynchronization {
                override fun afterCommit() = removeObjects()
            })
        } else {
            removeObjects()
        }
        log.info(
            "Invoice files removed with their owner {} {} {}",
            kv(EVENT, "REMOVED_WITH_OWNER"),
            kv(OWNER, "$owner:$ownerId"),
            kv(ACTOR, actor()),
        )
    }

    private fun countInUse(owner: EntityType, ownerId: UUID): Long {
        val confirmed = documentRepository.countByEntityTypeAndEntityIdAndDocTypeAndStatus(
            owner,
            ownerId,
            DocumentType.INVOICE_DOCUMENT,
            DocumentStatus.ACTIVE,
        )
        val linkLifetime = Duration.ofMinutes(storageProperties.presignedUploadExpiryMinutes)
        val inFlight = documentRepository.countByEntityTypeAndEntityIdAndDocTypeAndStatusAndCreatedAtAfter(
            owner,
            ownerId,
            DocumentType.INVOICE_DOCUMENT,
            DocumentStatus.PENDING,
            Instant.now().minus(linkLifetime),
        )
        return confirmed + inFlight
    }

    private fun actor(): String =
        AthleteEventService.currentActor().let {
            if (it.startsWith(ADMIN_PREFIX)) ADMIN_PREFIX + maskEmail(it.removePrefix(ADMIN_PREFIX)) else it
        }

    private fun requireOwner(owner: EntityType, ownerId: UUID) {
        val exists = when (owner) {
            EntityType.FINANCIAL_ENTRY -> entryRepository.existsById(ownerId)
            EntityType.INVOICE -> invoiceRepository.existsById(ownerId)
            else -> error("$owner cannot hold invoice files")
        }
        if (!exists) throw NotFoundException(Messages.ATTACHMENT_NOT_FOUND)
    }

    companion object {
        const val MAX_PER_OWNER = 5
        private const val ADMIN_PREFIX = "admin:"
        private const val EVENT = "attachment_event"
        private const val OWNER = "attachment_owner"
        private const val FILE = "attachment_file"
        private const val ACTOR = "attachment_actor"
    }
}
