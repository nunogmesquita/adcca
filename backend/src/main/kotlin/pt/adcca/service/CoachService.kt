package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.CoachDocumentResponse
import pt.adcca.controller.dto.CoachResponse
import pt.adcca.controller.dto.UpdateCoachRequest
import pt.adcca.error.NotFoundException
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.CoachRepository
import java.util.UUID

@Service
class CoachService(
    private val coachRepository: CoachRepository,
    private val documentService: DocumentService,
) {

    @Transactional(readOnly = true)
    fun getCoachById(id: UUID): CoachResponse {
        val coach = coachRepository.findById(id)
            .orElseThrow { NotFoundException("Treinador não encontrado: $id") }
        return coach.toResponse(documentService)
    }

    @Transactional
    fun updateCoach(id: UUID, request: UpdateCoachRequest): CoachResponse {
        val coach = coachRepository.findById(id)
            .orElseThrow { NotFoundException("Treinador não encontrado: $id") }
        coach.name = request.name.trim()
        coach.birthDate = request.birthDate
        coach.specialities = request.specialities ?: emptyList()
        coach.phone = request.phone?.ifBlank { null }
        coach.email = request.email?.ifBlank { null }
        coach.nif = request.nif?.ifBlank { null }
        coach.cc = request.cc?.ifBlank { null }
        coach.monthlyPayment = request.monthlyPayment
        return coachRepository.save(coach).toResponse(documentService)
    }

    @Transactional
    fun deleteCoach(id: UUID) {
        if (!coachRepository.existsById(id)) throw NotFoundException("Treinador não encontrado: $id")
        coachRepository.deleteById(id)
    }
}

private fun pt.adcca.model.Coach.toResponse(documentService: DocumentService): CoachResponse {
    val docs = documentService.getDocuments(EntityType.COACH, id!!)
    return CoachResponse(
        id = id.toString(),
        name = name,
        birthDate = birthDate?.toString(),
        specialities = specialities,
        phone = phone,
        email = email,
        nif = nif,
        cc = cc,
        monthlyPayment = monthlyPayment,
        documents = docs.map { doc ->
            CoachDocumentResponse(
                id = doc.id,
                docType = doc.docType,
                label = when (doc.docType) {
                    DocumentType.PHOTO.name -> "Fotografia"
                    DocumentType.CITIZEN_CARD.name -> "Cartão de Cidadão"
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
