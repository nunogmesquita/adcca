package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.CoachDocumentResponse
import pt.adcca.controller.dto.CoachResponse
import pt.adcca.controller.dto.CreateCoachRequest
import pt.adcca.controller.dto.UpdateCoachRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Coach
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.SportRepository

@Service
class CoachService(
    private val coachRepository: CoachRepository,
    private val documentService: DocumentService,
    private val coachPaymentService: CoachPaymentService,
    private val sportRepository: SportRepository,
) {

    @Transactional(readOnly = true)
    fun getCoachById(id: UUID): CoachResponse {
        val coach = coachRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.COACH_NOT_FOUND.format(id)) }
        return coach.toResponse(documentService)
    }

    @Transactional
    fun createCoach(request: CreateCoachRequest): CoachResponse {
        validateSports(request.sports)
        val coach = Coach(name = request.name.trim())
        coach.applyFieldsFrom(request)
        val saved = coachRepository.save(coach)
        coachPaymentService.syncMonthlyTemplate(saved)
        return saved.toResponse(documentService)
    }

    @Transactional
    fun updateCoach(id: UUID, request: UpdateCoachRequest): CoachResponse {
        val coach = coachRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.COACH_NOT_FOUND.format(id)) }
        validateSports(request.sports)
        coach.applyFieldsFrom(request)
        val saved = coachRepository.save(coach)
        coachPaymentService.syncMonthlyTemplate(saved)
        return saved.toResponse(documentService)
    }

    private fun validateSports(sports: List<String>?) {
        val requested = sports.orEmpty().toSet()
        if (requested.isEmpty()) return
        val known = sportRepository.findAllById(requested).map { it.sport }.toSet()
        val unknown = requested - known
        if (unknown.isNotEmpty()) {
            throw BadRequestException(Messages.COACH_SPORT_INVALID.format(unknown.sorted().joinToString()))
        }
    }

    @Transactional
    fun deleteCoach(id: UUID) {
        if (!coachRepository.existsById(id)) throw NotFoundException(Messages.COACH_NOT_FOUND.format(id))
        coachRepository.deleteById(id)
    }
}

private fun Coach.toResponse(documentService: DocumentService): CoachResponse {
    val docs = documentService.getDocuments(EntityType.COACH, id!!)
    return CoachResponse(
        id = id.toString(),
        name = name,
        birthDate = birthDate?.toString(),
        sports = sports,
        phone = phone,
        email = email,
        nif = nif,
        cc = cc,
        monthlyPayment = monthlyPayment,
        hasAccount = cognitoSub != null,
        documents = docs.map { doc ->
            CoachDocumentResponse(
                id = doc.id,
                docType = doc.docType,
                label = when (doc.docType) {
                    DocumentType.PHOTO.name -> AthleteService.PHOTO_DOCUMENT_TYPE
                    DocumentType.CITIZEN_CARD.name -> AthleteService.CC_DOCUMENT_TYPE
                    DocumentType.COACH_CERTIFICATE.name -> AthleteService.COACH_CERTIFICATE_DOCUMENT_TYPE
                    DocumentType.CRIMINAL_RECORD.name -> AthleteService.CRIMINAL_RECORD_DOCUMENT_TYPE
                    else -> doc.docType
                },
                fileName = doc.fileName,
                contentType = doc.contentType,
                downloadUrl = doc.downloadUrl,
                uploadedAt = doc.uploadedAt,
            )
        },
        photoUrl = docs.find { it.docType == DocumentType.PHOTO.name }?.downloadUrl,
    )
}
