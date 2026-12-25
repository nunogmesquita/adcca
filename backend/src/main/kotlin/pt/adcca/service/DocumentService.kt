package pt.adcca.service

import java.time.Duration
import java.time.Instant
import java.util.UUID
import org.springframework.context.ApplicationEventPublisher
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.StorageProperties
import pt.adcca.controller.dto.DocumentResponse
import pt.adcca.controller.dto.UploadUrlResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Document
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.DocumentRepository

@Service
@Suppress("TooManyFunctions")
class DocumentService(
    private val documentRepository: DocumentRepository,
    private val storageService: StorageService,
    private val storageProperties: StorageProperties,
    private val eventPublisher: ApplicationEventPublisher,
) {

    @Transactional
    fun requestUpload(
        entityType: EntityType,
        entityId: UUID,
        docType: DocumentType,
        fileName: String,
        contentType: String,
        fileSize: Long,
        publicUpload: Boolean = false,
        replaceDocumentId: UUID? = null,
    ): UploadUrlResponse {
        validateFileSize(docType, fileSize)
        validateContentType(docType, contentType)

        if (publicUpload) {
            handlePublicReplace(entityType, entityId, docType, replaceDocumentId)
        } else if (!keepsEveryUpload(entityType, docType)) {
            removeExistingDocument(entityType, entityId, docType)
        }

        // The stored extension follows the validated content type, never the caller's file name.
        val extension = EXTENSION_BY_CONTENT_TYPE[contentType.lowercase().substringBefore(';').trim()] ?: "bin"
        val gallery = entityType == EntityType.GALLERY_ALBUM
        // Gallery files sit under their own prefix: CloudFront serves that prefix and nothing else.
        val s3Key = if (gallery) {
            "$GALLERY_PREFIX/$entityId/${UUID.randomUUID()}.$extension"
        } else {
            "documents/${entityType.name}/$entityId/${docType.name}/${UUID.randomUUID()}.$extension"
        }

        val document = Document(
            entityType = entityType,
            entityId = entityId,
            docType = docType,
            fileName = fileName,
            contentType = contentType,
            fileSize = fileSize,
            s3Key = s3Key,
            status = DocumentStatus.PENDING,
        )
        documentRepository.save(document)

        val expiry = Duration.ofMinutes(storageProperties.presignedUploadExpiryMinutes)
        // A gallery upload is tagged PENDING until confirmed, so an abandoned one expires by itself.
        val uploadUrl = if (gallery) {
            storageService.generatePresignedTaggedUploadUrl(s3Key, contentType, fileSize, expiry, PENDING_TAG)
        } else {
            storageService.generatePresignedUploadUrl(s3Key, contentType, fileSize, expiry)
        }

        return UploadUrlResponse(
            documentId = document.id.toString(),
            uploadUrl = uploadUrl.toString(),
            expiresInSeconds = expiry.toSeconds(),
            headers = if (gallery) mapOf(TAGGING_HEADER to PENDING_TAG) else null,
        )
    }

    @Transactional
    fun confirmUpload(documentId: UUID): DocumentResponse {
        val document = documentRepository.findById(documentId)
            .orElseThrow { NotFoundException(Messages.DOCUMENT_NOT_FOUND) }

        if (document.status == DocumentStatus.ACTIVE) {
            return toResponse(document)
        }

        val head = storageService.readStart(document.s3Key, FileSignatures.HEAD_BYTES)
            ?: throw BadRequestException(Messages.DOCUMENT_FILE_NOT_FOUND)
        if (!FileSignatures.matches(document.contentType, head)) {
            // Never kept: what was sent is not the kind of file it claimed to be.
            storageService.deleteObject(document.s3Key)
            throw BadRequestException(Messages.DOCUMENT_CONTENT_MISMATCH)
        }

        if (document.entityType == EntityType.GALLERY_ALBUM) storageService.removeTags(document.s3Key)
        document.status = DocumentStatus.ACTIVE
        document.uploadedAt = Instant.now()
        documentRepository.save(document)
        if (document.entityType == EntityType.COACH && document.docType == DocumentType.CITIZEN_CARD) {
            eventPublisher.publishEvent(CoachCardConfirmedEvent(document.entityId))
        }

        return toResponse(document)
    }

    /** The documents [ids], whatever their status: the gallery signs and deletes them in bulk. */
    @Transactional(readOnly = true)
    fun findAll(ids: Collection<UUID>): List<Document> =
        if (ids.isEmpty()) emptyList() else documentRepository.findAllById(ids)

    /** Removes [ids] and their files; already removed ones are skipped. */
    @Transactional
    fun deleteDocuments(ids: Collection<UUID>) {
        if (ids.isEmpty()) return
        val documents = documentRepository.findAllById(ids)
        documents.forEach { storageService.deleteObject(it.s3Key) }
        documentRepository.deleteAll(documents)
    }

    @Transactional(readOnly = true)
    fun entityIdOf(documentId: UUID): UUID =
        documentRepository.findById(documentId)
            .orElseThrow { NotFoundException(Messages.DOCUMENT_NOT_FOUND) }
            .entityId

    @Transactional(readOnly = true)
    fun entityTypeOf(documentId: UUID): EntityType =
        documentRepository.findById(documentId)
            .orElseThrow { NotFoundException(Messages.DOCUMENT_NOT_FOUND) }
            .entityType

    @Transactional(readOnly = true)
    fun docTypeOf(documentId: UUID): DocumentType =
        documentRepository.findById(documentId)
            .orElseThrow { NotFoundException(Messages.DOCUMENT_NOT_FOUND) }
            .docType

    /** The document, once it is known to be [docType] of this owner; anything else is not found. */
    @Transactional(readOnly = true)
    fun requireOwned(documentId: UUID, entityType: EntityType, entityId: UUID, docType: DocumentType): Document {
        val document = documentRepository.findById(documentId).orElse(null)
        val owned = document != null && document.entityType == entityType &&
            document.entityId == entityId && document.docType == docType
        if (!owned) throw NotFoundException(Messages.ATTACHMENT_NOT_FOUND)
        return document!!
    }

    fun getDocuments(entityType: EntityType, entityId: UUID): List<DocumentResponse> {
        return documentRepository.findByEntityTypeAndEntityId(entityType, entityId)
            .filter { it.status == DocumentStatus.ACTIVE }
            .map { toResponse(it) }
    }

    /** Which documents many entities have, with one query and no signed links. */
    fun getDocumentTypes(entityType: EntityType, entityIds: Collection<UUID>): Map<UUID, List<String>> {
        if (entityIds.isEmpty()) return emptyMap()
        return documentRepository.findByEntityTypeAndEntityIdIn(entityType, entityIds)
            .filter { it.status == DocumentStatus.ACTIVE }
            .groupBy({ it.entityId }, { it.docType.name })
    }

    /**
     * Download URLs of the photos of many entities with one query, signing only the photo that is
     * returned for each (the newest, when an entity has several). Entities without one are absent.
     */
    fun getPhotoUrls(entityType: EntityType, entityIds: Collection<UUID>): Map<UUID, String> =
        getNewestUrls(entityType, entityIds, DocumentType.PHOTO)

    /** Like [getPhotoUrls], for any document type: one signed link per entity, its newest file. */
    fun getNewestUrls(
        entityType: EntityType,
        entityIds: Collection<UUID>,
        docType: DocumentType,
    ): Map<UUID, String> {
        if (entityIds.isEmpty()) return emptyMap()
        val expiry = Duration.ofMinutes(storageProperties.presignedDownloadExpiryMinutes)
        return documentRepository
            .findByEntityTypeAndEntityIdInAndDocType(entityType, entityIds, docType)
            .filter { it.status == DocumentStatus.ACTIVE }
            .groupBy { it.entityId }
            .mapValues { (_, photos) ->
                val newest = photos.maxBy { it.uploadedAt ?: Instant.EPOCH }
                storageService.generatePresignedDownloadUrl(newest.s3Key, expiry).toString()
            }
    }

    fun getDownloadUrl(documentId: UUID): String {
        val document = documentRepository.findById(documentId)
            .orElseThrow { NotFoundException(Messages.DOCUMENT_NOT_FOUND) }

        if (document.status != DocumentStatus.ACTIVE) {
            throw BadRequestException(Messages.NOT_CONFIRMED_DOCUMENT)
        }

        val expiry = Duration.ofMinutes(storageProperties.presignedDownloadExpiryMinutes)
        return storageService.generatePresignedDownloadUrl(document.s3Key, expiry).toString()
    }

    /** Removes every document of one owner, with their files (a deleted edition's poster). */
    @Transactional
    fun deleteAllOf(entityType: EntityType, entityId: UUID) {
        deleteDocuments(documentRepository.findByEntityTypeAndEntityId(entityType, entityId).mapNotNull { it.id })
    }

    @Transactional
    fun deleteDocument(documentId: UUID) {
        deleteDocumentInternal(documentId)
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    fun deleteDocumentAfterOwnerCommit(documentId: UUID) {
        deleteDocumentInternal(documentId)
    }

    @Transactional(readOnly = true)
    fun validateNewsImage(documentId: UUID, newsArticleId: UUID) {
        if (!isActiveDocument(documentId, EntityType.NEWS, newsArticleId, DocumentType.NEWS_IMAGE)) {
            throw BadRequestException(Messages.NEWS_IMAGE_INVALID)
        }
    }

    @Transactional(readOnly = true)
    fun validateEquipmentImage(documentId: UUID, equipmentItemId: UUID) {
        if (!isActiveDocument(documentId, EntityType.EQUIPMENT_ITEM, equipmentItemId, DocumentType.EQUIPMENT_IMAGE)) {
            throw BadRequestException(Messages.EQUIPMENT_IMAGE_INVALID)
        }
    }

    /** A crest must be a confirmed upload for that club. */
    @Transactional(readOnly = true)
    fun isClubCrest(documentId: UUID, clubId: UUID): Boolean =
        isActiveDocument(documentId, EntityType.OPPONENT_CLUB, clubId, DocumentType.CLUB_CREST)

    /** A diagram must be a confirmed upload of the right kind. */
    @Transactional(readOnly = true)
    fun validateExerciseDiagram(documentId: UUID) {
        val document = documentRepository.findById(documentId).orElse(null)
        val valid = document != null &&
            document.entityType == EntityType.EXERCISE &&
            document.docType == DocumentType.EXERCISE_DIAGRAM &&
            document.status == DocumentStatus.ACTIVE
        if (!valid) throw BadRequestException(Messages.EXERCISE_DIAGRAM_INVALID)
    }

    /** A shared PDF must be a confirmed upload of the coach who adds it. */
    @Transactional(readOnly = true)
    fun validateCoachResource(documentId: UUID, coachId: UUID) {
        if (!isActiveDocument(documentId, EntityType.COACH_RESOURCE, coachId, DocumentType.COACH_RESOURCE)) {
            throw BadRequestException(Messages.COACH_RESOURCE_FILE_INVALID)
        }
    }

    /** Download URLs for confirmed documents; ids that are unknown or unconfirmed are absent. */
    @Transactional(readOnly = true)
    fun validateClearance(documentId: UUID, injuryId: UUID) {
        if (!isActiveDocument(documentId, EntityType.INJURY, injuryId, DocumentType.MEDICAL_CLEARANCE)) {
            throw BadRequestException(Messages.INJURY_CLEARANCE_FILE)
        }
    }

    fun getDownloadUrls(documentIds: Collection<UUID>): Map<UUID, String> {
        if (documentIds.isEmpty()) return emptyMap()
        val expiry = Duration.ofMinutes(storageProperties.presignedDownloadExpiryMinutes)
        return documentRepository.findAllById(documentIds)
            .filter { it.status == DocumentStatus.ACTIVE }
            .associate { it.id!! to storageService.generatePresignedDownloadUrl(it.s3Key, expiry).toString() }
    }

    private fun isActiveDocument(
        documentId: UUID,
        entityType: EntityType,
        entityId: UUID,
        docType: DocumentType,
    ): Boolean {
        val document = documentRepository.findById(documentId).orElse(null) ?: return false
        return document.entityType == entityType &&
            document.entityId == entityId &&
            document.docType == docType &&
            document.status == DocumentStatus.ACTIVE
    }

    /**
     * Decides whether a public (unauthenticated) upload is allowed when a document already exists
     * for the same slot.
     *
     * A public caller must never destroy an arbitrary document by guessing an entity id. Replacing
     * is therefore only allowed when the caller supplies the id of the exact document it is
     * replacing (proving it owns that document) and that document matches the target slot. Any other
     * case where an ACTIVE document already exists is refused.
     */
    private fun handlePublicReplace(
        entityType: EntityType,
        entityId: UUID,
        docType: DocumentType,
        replaceDocumentId: UUID?,
    ) {
        val existing = documentRepository.findByEntityTypeAndEntityIdAndDocType(entityType, entityId, docType)
            ?: return

        if (existing.status != DocumentStatus.ACTIVE) {
            // A stale PENDING document for the slot can always be cleared and re-created.
            removeExistingDocument(entityType, entityId, docType)
            return
        }

        if (replaceDocumentId == null || existing.id != replaceDocumentId) {
            throw BadRequestException(Messages.DOCUMENT_ALREADY_EXISTS)
        }

        removeExistingDocument(entityType, entityId, docType)
    }

    private fun removeExistingDocument(entityType: EntityType, entityId: UUID, docType: DocumentType) {
        val existing = documentRepository.findByEntityTypeAndEntityIdAndDocType(entityType, entityId, docType)
            ?: return
        if (existing.status == DocumentStatus.ACTIVE) {
            storageService.deleteObject(existing.s3Key)
        }
        documentRepository.delete(existing)
        documentRepository.flush()
    }

    private fun deleteDocumentInternal(documentId: UUID) {
        val document = documentRepository.findById(documentId)
            .orElseThrow { NotFoundException(Messages.DOCUMENT_NOT_FOUND) }

        storageService.deleteObject(document.s3Key)
        documentRepository.delete(document)
    }

    /**
     * News images pile up, exercise diagrams must outlive the exercise versions and plans that use
     * them, and a coach can share many PDFs. A certification file is replaced only once the new one is in.
     */
    private fun keepsEveryUpload(entityType: EntityType, docType: DocumentType): Boolean =
        (entityType == EntityType.NEWS && docType == DocumentType.NEWS_IMAGE) ||
            entityType == EntityType.CERTIFICATION ||
            docType == DocumentType.EXERCISE_DIAGRAM ||
            docType == DocumentType.COACH_RESOURCE ||
            docType == DocumentType.MEDICAL_CLEARANCE ||
            docType == DocumentType.INVOICE_DOCUMENT ||
            docType == DocumentType.GALLERY_MEDIA ||
            docType == DocumentType.GALLERY_THUMB

    private fun toResponse(document: Document): DocumentResponse {
        val downloadUrl = if (document.status == DocumentStatus.ACTIVE) {
            val expiry = Duration.ofMinutes(storageProperties.presignedDownloadExpiryMinutes)
            storageService.generatePresignedDownloadUrl(document.s3Key, expiry).toString()
        } else {
            null
        }

        return DocumentResponse(
            id = document.id.toString(),
            entityType = document.entityType.name,
            entityId = document.entityId.toString(),
            docType = document.docType.name,
            fileName = document.fileName,
            contentType = document.contentType,
            fileSize = document.fileSize,
            downloadUrl = downloadUrl,
            uploadedAt = document.uploadedAt?.toString(),
        )
    }

    private fun validateFileSize(docType: DocumentType, fileSize: Long) {
        val limit = when (docType) {
            DocumentType.COACH_RESOURCE -> storageProperties.maxResourceFileSizeBytes
            DocumentType.GALLERY_MEDIA -> storageProperties.maxGalleryMediaSizeBytes
            DocumentType.CERT_DOSSIER -> storageProperties.maxDossierSizeBytes
            else -> storageProperties.maxFileSizeBytes
        }
        if (fileSize > limit) {
            throw BadRequestException(Messages.MAX_SIZE_DOCUMENT.format(limit / BYTES_PER_MB))
        }
    }

    /**
     * News images must be raster images (SVG can carry scripts); every other document must be one of
     * the accepted document types (PDF or common image formats), and a coach resource must be a PDF.
     * Prevents uploading arbitrary content types.
     */
    private fun validateContentType(docType: DocumentType, contentType: String) {
        val normalized = contentType.lowercase().substringBefore(';').trim()
        val allowed = when (docType) {
            DocumentType.NEWS_IMAGE -> ALLOWED_NEWS_IMAGE_CONTENT_TYPES
            DocumentType.EXERCISE_DIAGRAM, DocumentType.CLUB_CREST, DocumentType.FERIAS_POSTER ->
                ALLOWED_DIAGRAM_CONTENT_TYPES
            DocumentType.COACH_RESOURCE -> ALLOWED_COACH_RESOURCE_CONTENT_TYPES
            DocumentType.GALLERY_MEDIA -> GALLERY_MEDIA_CONTENT_TYPES
            DocumentType.GALLERY_THUMB -> GALLERY_THUMB_CONTENT_TYPES
            else -> ALLOWED_DOCUMENT_CONTENT_TYPES
        }
        if (normalized !in allowed) {
            throw BadRequestException(Messages.DOCUMENT_CONTENT_TYPE_INVALID)
        }
    }

    companion object {
        private const val BYTES_PER_MB = 1024L * 1024L

        /** The key prefix of gallery files, the one path CloudFront serves from this bucket. */
        const val GALLERY_PREFIX = "galeria-media"
        const val TAGGING_HEADER = "x-amz-tagging"
        const val PENDING_TAG = "status=PENDING"

        val GALLERY_VIDEO_CONTENT_TYPES = setOf("video/mp4", "video/quicktime", "video/webm")
        val GALLERY_THUMB_CONTENT_TYPES = setOf("image/jpeg")
        val GALLERY_MEDIA_CONTENT_TYPES = GALLERY_THUMB_CONTENT_TYPES + GALLERY_VIDEO_CONTENT_TYPES
        private val EXTENSION_BY_CONTENT_TYPE = mapOf(
            "application/pdf" to "pdf",
            "image/jpeg" to "jpg",
            "image/jpg" to "jpg",
            "image/png" to "png",
            "image/webp" to "webp",
            "image/gif" to "gif",
            "image/heic" to "heic",
            "video/mp4" to "mp4",
            "video/quicktime" to "mov",
            "video/webm" to "webm",
        )
        private val ALLOWED_DIAGRAM_CONTENT_TYPES = setOf("image/jpeg", "image/jpg", "image/png", "image/webp")
        private val ALLOWED_NEWS_IMAGE_CONTENT_TYPES = ALLOWED_DIAGRAM_CONTENT_TYPES
        private val ALLOWED_COACH_RESOURCE_CONTENT_TYPES = setOf("application/pdf")
        private val ALLOWED_DOCUMENT_CONTENT_TYPES = setOf(
            "application/pdf",
            "image/jpeg",
            "image/jpg",
            "image/png",
            "image/webp",
        )
    }
}
