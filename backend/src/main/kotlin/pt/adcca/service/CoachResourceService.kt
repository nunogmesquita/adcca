package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.CoachResourceRequest
import pt.adcca.controller.dto.CoachResourceResponse
import pt.adcca.controller.dto.DocumentResponse
import pt.adcca.controller.dto.RequestCoachResourceUploadRequest
import pt.adcca.controller.dto.UploadUrlResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.ForbiddenException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.CoachResource
import pt.adcca.model.enums.CoachResourceKind
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.CoachResourceRepository

/** Who is looking at Documentação; an admin may have no coach record. */
data class CoachResourceViewer(val coachId: UUID?, val isAdmin: Boolean) {
    fun canDelete(resource: CoachResource): Boolean =
        isAdmin || (resource.authorId != null && resource.authorId == coachId)
}

/**
 * Documentação: what the club's coaches share to prepare the season. Any coach adds a link or a PDF;
 * its author or an admin removes it.
 */
@Service
class CoachResourceService(
    private val resourceRepository: CoachResourceRepository,
    private val coachRepository: CoachRepository,
    private val documentService: DocumentService,
) {

    @Transactional(readOnly = true)
    fun list(viewer: CoachResourceViewer): List<CoachResourceResponse> {
        val resources = resourceRepository.findAllByOrderByTitleAsc()
        val names = coachRepository.findAllById(resources.mapNotNull { it.authorId }.toSet())
            .associate { it.id!! to it.name }
        val files = documentService.getDownloadUrls(resources.mapNotNull { it.documentId })
        return resources.map { resource ->
            toResponse(resource, viewer, names[resource.authorId], files[resource.documentId])
        }
    }

    @Transactional
    fun create(coachId: UUID, request: CoachResourceRequest): CoachResourceResponse {
        val isFile = request.kind == CoachResourceKind.PDF
        val url = if (isFile) null else HttpsLinks.required(request.url)
        val documentId = if (isFile) fileOf(coachId, request) else null
        val resource = resourceRepository.save(
            CoachResource(
                title = request.title.trim(),
                category = request.category,
                kind = request.kind,
                source = request.source?.trim()?.ifBlank { null },
                url = url,
                documentId = documentId,
                authorId = coachId,
            ),
        )
        val author = coachRepository.findById(coachId).map { it.name }.orElse(null)
        val file = documentId?.let { documentService.getDownloadUrls(listOf(it))[it] }
        return toResponse(resource, CoachResourceViewer(coachId, isAdmin = false), author, file)
    }

    @Transactional
    fun delete(viewer: CoachResourceViewer, id: UUID) {
        val resource = resourceRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.COACH_RESOURCE_NOT_FOUND) }
        if (!viewer.canDelete(resource)) throw ForbiddenException(Messages.COACH_RESOURCE_ONLY_AUTHOR_DELETES)
        resourceRepository.delete(resource)
        resourceRepository.flush()
        resource.documentId?.let(documentService::deleteDocument)
    }

    fun requestUpload(coachId: UUID, request: RequestCoachResourceUploadRequest): UploadUrlResponse =
        documentService.requestUpload(
            entityType = EntityType.COACH_RESOURCE,
            entityId = coachId,
            docType = DocumentType.COACH_RESOURCE,
            fileName = request.fileName,
            contentType = request.contentType,
            fileSize = request.fileSize,
        )

    /** A coach confirms only the files they uploaded. */
    fun confirmUpload(coachId: UUID, documentId: UUID): DocumentResponse {
        if (documentService.entityIdOf(documentId) != coachId) {
            throw ForbiddenException(Messages.COACH_RESOURCE_FILE_NOT_YOURS)
        }
        return documentService.confirmUpload(documentId)
    }

    private fun fileOf(coachId: UUID, request: CoachResourceRequest): UUID {
        val documentId = request.documentId ?: throw BadRequestException(Messages.COACH_RESOURCE_FILE_INVALID)
        documentService.validateCoachResource(documentId, coachId)
        if (resourceRepository.existsByDocumentId(documentId)) {
            throw BadRequestException(Messages.COACH_RESOURCE_FILE_INVALID)
        }
        return documentId
    }

    private fun toResponse(
        resource: CoachResource,
        viewer: CoachResourceViewer,
        authorName: String?,
        fileUrl: String?,
    ) = CoachResourceResponse(
        id = resource.id!!,
        title = resource.title,
        category = resource.category,
        kind = resource.kind,
        source = resource.source,
        url = resource.url ?: fileUrl,
        authorName = authorName,
        canDelete = viewer.canDelete(resource),
        createdAt = resource.createdAt!!,
    )
}
