package pt.adcca.service.parentportal

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.PortalConsentUpdate
import pt.adcca.controller.dto.PortalOwnCardUploadRequest
import pt.adcca.controller.dto.PortalUploadRequest
import pt.adcca.controller.dto.UploadUrlResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Athlete
import pt.adcca.model.ConsentSource
import pt.adcca.model.FieldChange
import pt.adcca.model.Parent
import pt.adcca.model.ParentChangeActor
import pt.adcca.model.ParentChangeKind
import pt.adcca.model.enums.DocumentStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.DocumentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.service.DocumentService
import pt.adcca.service.familychanges.FamilyChangeLogService

/**
 * Consents and documents a parent manages in the portal. Withdrawing a consent is as easy as giving
 * it, and each answer is kept with its time. A new photo or Cartão de Cidadão replaces the old file
 * straight away, with no review; a new card also needs its expiry date, which ends the club's
 * "send us the new card" reminders.
 */
@Service
class ParentPortalPaperworkService(
    private val submissionRepository: EnrollmentSubmissionRepository,
    private val documentService: DocumentService,
    private val documentRepository: DocumentRepository,
    private val athleteRepository: AthleteRepository,
    private val parentRepository: ParentRepository,
    private val changeLog: FamilyChangeLogService,
) {

    /** Where the guardian's own new Cartão de Cidadão goes; it replaces the one the club has. */
    @Transactional
    fun requestOwnCardUpload(parent: Parent, request: PortalOwnCardUploadRequest): UploadUrlResponse {
        val existing = documentRepository.findByEntityTypeAndEntityIdAndDocType(
            EntityType.PARENT,
            parent.id!!,
            DocumentType.CITIZEN_CARD,
        )
        return documentService.requestUpload(
            entityType = EntityType.PARENT,
            entityId = parent.id!!,
            docType = DocumentType.CITIZEN_CARD,
            fileName = request.fileName,
            contentType = request.contentType,
            fileSize = request.fileSize!!,
            publicUpload = true,
            replaceDocumentId = existing?.takeIf { it.status == DocumentStatus.ACTIVE }?.id,
        )
    }

    /** Marks the guardian's new card as theirs and sets its expiry date, which ends the CC alert. */
    @Transactional
    fun confirmOwnCard(parent: Parent, documentId: UUID, ccValidity: java.time.LocalDate?) {
        val document = documentRepository.findById(documentId).orElse(null)
            ?.takeIf {
                it.entityType == EntityType.PARENT && it.entityId == parent.id &&
                    it.docType == DocumentType.CITIZEN_CARD
            }
            ?: throw NotFoundException(Messages.DOCUMENT_NOT_FOUND)
        if (ccValidity == null) throw BadRequestException(Messages.PARENT_PORTAL_CC_VALIDITY_REQUIRED)
        if (ccValidity.isBefore(java.time.LocalDate.now(pt.adcca.config.BusinessTime.ZONE_ID))) {
            throw BadRequestException(Messages.PARENT_PORTAL_CC_VALIDITY_PAST)
        }
        documentService.confirmUpload(document.id!!)
        val changes = mutableListOf(FieldChange("document", null, document.docType.name))
        if (ccValidity != parent.ccValidity) {
            changes += FieldChange("ccValidity", parent.ccValidity?.toString(), ccValidity.toString())
            parent.ccValidity = ccValidity
            parentRepository.save(parent)
        }
        changeLog.record(parent.id!!, null, ParentChangeKind.DOCUMENT, ParentChangeActor.PARENT, changes)
    }

    @Transactional
    fun updateConsents(parent: Parent, athlete: Athlete, request: PortalConsentUpdate) {
        val changes = mutableListOf<FieldChange>()
        // The data and cancellation consents belong to an enrolment; the image one to the athlete.
        if (request.cancel != null || request.data != null) answerPendingConsents(athlete, request, changes)
        request.image?.takeIf { it != (athlete.imageConsent == true) }?.let { granted ->
            changes += FieldChange("consentImage", (!granted).toString(), granted.toString())
        }
        request.image?.let {
            athlete.imageConsent = it
            athleteRepository.save(athlete)
        }
        changeLog.record(parent.id!!, athlete.id, ParentChangeKind.CONSENT, ParentChangeActor.PARENT, changes)
    }

    private fun answerPendingConsents(
        athlete: Athlete,
        request: PortalConsentUpdate,
        changes: MutableList<FieldChange>,
    ) {
        val latest = submissionRepository.findByAthleteId(athlete.id!!).maxByOrNull { it.createdAt!! }
            ?: throw BadRequestException(Messages.CONSENT_NO_ENROLLMENT)
        // Answering consents the club never asked (an enrolment it made): both are required.
        if (request.cancel != true || request.data != true) {
            throw BadRequestException(Messages.ENROLLMENT_CONSENTS_REQUIRED)
        }
        if (!latest.consentsPending) return
        val image = request.image ?: athlete.imageConsent
        latest.recordConsents(cancel = true, data = true, image = image, source = ConsentSource.PORTAL)
        submissionRepository.save(latest)
        changes += FieldChange("consents", null, ConsentSource.PORTAL.name)
    }

    @Transactional
    fun requestUpload(athlete: Athlete, request: PortalUploadRequest): UploadUrlResponse {
        val docType = DocumentType.valueOf(request.docType)
        val existing = documentRepository.findByEntityTypeAndEntityIdAndDocType(
            EntityType.ATHLETE,
            athlete.id!!,
            docType,
        )
        return documentService.requestUpload(
            entityType = EntityType.ATHLETE,
            entityId = athlete.id!!,
            docType = docType,
            fileName = request.fileName,
            contentType = request.contentType,
            fileSize = request.fileSize!!,
            publicUpload = true,
            replaceDocumentId = existing?.takeIf { it.status == DocumentStatus.ACTIVE }?.id,
        )
    }

    /** Takes away a photo or Cartão de Cidadão the parent handed in; the card's expiry date stays. */
    @Transactional
    fun removeDocument(parent: Parent, athlete: Athlete, documentId: UUID) {
        val document = documentRepository.findById(documentId).orElse(null)
            ?.takeIf {
                it.entityType == EntityType.ATHLETE && it.entityId == athlete.id &&
                    it.status == DocumentStatus.ACTIVE && it.docType in PARENT_DOCUMENTS
            }
            ?: throw NotFoundException(Messages.DOCUMENT_NOT_FOUND)
        documentService.deleteDocument(documentId)
        changeLog.record(
            parent.id!!,
            athlete.id,
            ParentChangeKind.DOCUMENT,
            ParentChangeActor.PARENT,
            listOf(FieldChange("document", document.docType.name, null)),
        )
    }

    /** Marks the uploaded file as the child's; a new card also sets its expiry date. */
    @Transactional
    fun confirmUpload(parent: Parent, athlete: Athlete, documentId: UUID, ccValidity: java.time.LocalDate?) {
        val document = documentRepository.findById(documentId).orElse(null)
            ?.takeIf { it.entityType == EntityType.ATHLETE && it.entityId == athlete.id }
            ?: throw NotFoundException(Messages.DOCUMENT_NOT_FOUND)
        val isCard = document.docType == DocumentType.CITIZEN_CARD
        if (isCard && ccValidity == null) throw BadRequestException(Messages.PARENT_PORTAL_CC_VALIDITY_REQUIRED)
        if (isCard && ccValidity!!.isBefore(java.time.LocalDate.now(pt.adcca.config.BusinessTime.ZONE_ID))) {
            throw BadRequestException(Messages.PARENT_PORTAL_CC_VALIDITY_PAST)
        }
        documentService.confirmUpload(documentId)
        val changes = mutableListOf(FieldChange("document", null, document.docType.name))
        if (isCard && ccValidity != athlete.ccValidity) {
            changes += FieldChange("ccValidity", athlete.ccValidity?.toString(), ccValidity.toString())
            athlete.ccValidity = ccValidity
            athlete.ccRenewalRequestedAt = null
            athleteRepository.save(athlete)
        }
        changeLog.record(parent.id!!, athlete.id, ParentChangeKind.DOCUMENT, ParentChangeActor.PARENT, changes)
    }

    private companion object {
        val PARENT_DOCUMENTS = setOf(DocumentType.PHOTO, DocumentType.CITIZEN_CARD)
    }
}
