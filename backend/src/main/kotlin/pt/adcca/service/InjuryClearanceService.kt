package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.DocumentResponse
import pt.adcca.controller.dto.InjuryClearanceRequest
import pt.adcca.controller.dto.InjuryClearanceUploadRequest
import pt.adcca.controller.dto.InjuryResponse
import pt.adcca.controller.dto.UploadUrlResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.AthleteInjury
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.AthleteInjuryRepository

/**
 * Who cleared a player, and the file that proves it. A concussion owed a clearance can always get one,
 * even with consent withdrawn, or the player would stay stuck behind its gate.
 */
@Service
class InjuryClearanceService(
    private val injuryRepository: AthleteInjuryRepository,
    private val consentService: PhysicalConsentService,
    private val documentService: DocumentService,
    private val mapper: InjuryResponseMapper,
) {

    fun requestUpload(athleteId: UUID, injuryId: UUID, request: InjuryClearanceUploadRequest): UploadUrlResponse {
        clearable(athleteId, injuryId)
        return documentService.requestUpload(
            entityType = EntityType.INJURY,
            entityId = injuryId,
            docType = DocumentType.MEDICAL_CLEARANCE,
            fileName = request.fileName.orEmpty(),
            contentType = request.contentType.orEmpty(),
            fileSize = request.fileSize ?: 0,
        )
    }

    fun confirmUpload(athleteId: UUID, injuryId: UUID, documentId: UUID): DocumentResponse {
        clearable(athleteId, injuryId)
        if (documentService.entityIdOf(documentId) != injuryId) {
            throw BadRequestException(Messages.INJURY_CLEARANCE_FILE)
        }
        return documentService.confirmUpload(documentId)
    }

    /** Replacing a clearance removes the file before it. */
    @Transactional
    fun save(athleteId: UUID, injuryId: UUID, coachId: UUID, request: InjuryClearanceRequest): InjuryResponse {
        val injury = clearable(athleteId, injuryId)
        val name = request.name?.trim()?.ifBlank { null }
        val documentId = request.documentId
        val complete = name != null && request.role != null && request.date != null
        if (!complete || documentId == null) throw BadRequestException(Messages.INJURY_CLEARANCE_INVALID)
        documentService.validateClearance(documentId, injuryId)
        val previous = injury.clearanceDocumentId
        injury.clearanceName = name
        injury.clearanceRole = request.role
        injury.clearanceDate = request.date
        injury.clearanceDocumentId = documentId
        injury.updatedBy = coachId
        val saved = injuryRepository.save(injury)
        if (previous != null && previous != documentId) documentService.deleteDocument(previous)
        return mapper.toResponse(saved)
    }

    private fun clearable(athleteId: UUID, injuryId: UUID): AthleteInjury {
        val injury = injuryRepository.findById(injuryId).filter { it.athleteId == athleteId }
            .orElseThrow { NotFoundException(Messages.INJURY_NOT_FOUND) }
        if (!injury.needsClearance && !consentService.granted(athleteId)) {
            throw BadRequestException(Messages.INJURY_NO_CONSENT)
        }
        return injury
    }
}
