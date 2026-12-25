package pt.adcca.service

import java.time.Instant
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.CertificationFile
import pt.adcca.controller.dto.CertificationFileResponse
import pt.adcca.controller.dto.CertificationUploadRequest
import pt.adcca.controller.dto.UploadUrlResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Document
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.DocumentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamRepository

/**
 * The files frozen for the certification: a team's dossier, and the season's injury register and weekly
 * map. The browser draws them and uploads them here; each stays as it was made until a new one replaces
 * it, and only once the new one has arrived.
 */
@Service
class CertificationFileService(
    private val documentService: DocumentService,
    private val documentRepository: DocumentRepository,
    private val seasonRepository: SeasonRepository,
    private val teamRepository: TeamRepository,
) {

    @Transactional
    fun requestUpload(request: CertificationUploadRequest): UploadUrlResponse {
        // Only the map completed by hand can be a scan or a photo.
        if (request.file != CertificationFile.WEEK_MAP_DONE && request.contentType != PDF) {
            throw BadRequestException(Messages.DOCUMENT_CONTENT_TYPE_INVALID)
        }
        return documentService.requestUpload(
            entityType = EntityType.CERTIFICATION,
            entityId = ownerOf(request),
            docType = TYPES.getValue(request.file),
            fileName = request.fileName,
            contentType = request.contentType,
            fileSize = request.fileSize,
        )
    }

    /** Checks the file arrived, then lets go of the one it replaces. */
    @Transactional
    fun confirm(documentId: UUID): CertificationFileResponse {
        val document = certificationDocument(documentId)
        documentService.confirmUpload(documentId)
        documentRepository.findByEntityTypeAndEntityId(EntityType.CERTIFICATION, document.entityId)
            .filter { it.docType == document.docType && it.id != documentId && it.status == DocumentStatus.ACTIVE }
            .forEach { documentService.deleteDocument(it.id!!) }
        return response(document)
    }

    @Transactional
    fun delete(documentId: UUID) = documentService.deleteDocument(certificationDocument(documentId).id!!)

    /** The newest file of each kind, by team or season id. */
    @Transactional(readOnly = true)
    fun of(ownerIds: Collection<UUID>): Map<UUID, Map<CertificationFile, CertificationFileResponse>> =
        documentRepository.findByEntityTypeAndEntityIdIn(EntityType.CERTIFICATION, ownerIds)
            .filter { it.status == DocumentStatus.ACTIVE }
            .groupBy { it.entityId }
            .mapValues { (_, documents) ->
                documents.groupBy { KINDS.getValue(it.docType) }
                    .mapValues { (_, same) -> response(same.maxBy { it.uploadedAt ?: Instant.EPOCH }) }
            }

    /** Lets go of the frozen files that name an athlete being erased; they can be made again without them. */
    @Transactional
    fun forgetAthlete(athleteId: UUID) {
        val teams = teamRepository.findByAthleteId(athleteId)
        val seasons = teams.map { it.activity.season }.distinct()
            .mapNotNull { seasonRepository.findByName(it).orElse(null)?.id }
        documentRepository.findByEntityTypeAndEntityIdIn(EntityType.CERTIFICATION, teams.map { it.id!! } + seasons)
            .filter { it.docType == DocumentType.CERT_DOSSIER || it.docType == DocumentType.CERT_INJURIES }
            .forEach { documentService.deleteDocument(it.id!!) }
    }

    private fun ownerOf(request: CertificationUploadRequest): UUID {
        if (request.file == CertificationFile.DOSSIER) {
            return request.teamId?.takeIf { teamRepository.existsById(it) }
                ?: throw NotFoundException(Messages.CERTIFICATION_TEAM_REQUIRED)
        }
        return request.season?.let { seasonRepository.findByName(it).orElse(null) }?.id
            ?: throw NotFoundException(Messages.SEASON_NOT_FOUND)
    }

    private fun certificationDocument(documentId: UUID): Document =
        documentRepository.findById(documentId).orElse(null)?.takeIf { it.entityType == EntityType.CERTIFICATION }
            ?: throw NotFoundException(Messages.DOCUMENT_NOT_FOUND)

    private fun response(document: Document) = CertificationFileResponse(
        documentId = document.id!!,
        fileName = document.fileName,
        savedAt = document.uploadedAt ?: Instant.now(),
        url = documentService.getDownloadUrl(document.id!!),
    )

    private companion object {
        const val PDF = "application/pdf"
        val TYPES = mapOf(
            CertificationFile.DOSSIER to DocumentType.CERT_DOSSIER,
            CertificationFile.INJURIES to DocumentType.CERT_INJURIES,
            CertificationFile.WEEK_MAP to DocumentType.CERT_WEEK_MAP,
            CertificationFile.WEEK_MAP_DONE to DocumentType.CERT_WEEK_MAP_DONE,
        )
        val KINDS = TYPES.entries.associate { (file, type) -> type to file }
    }
}
