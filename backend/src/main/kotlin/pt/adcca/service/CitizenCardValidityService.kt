package pt.adcca.service

import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.BusinessTime
import pt.adcca.controller.dto.DocumentResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.ParentChangeActor
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.DocumentRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.service.familychanges.FamilyChangeLogService
import pt.adcca.service.familychanges.FamilyFields

/**
 * Confirms an upload made by the club (admin or coach). A new Cartão de Cidadão comes with its
 * expiry date, which becomes the owner's CC validity so an old date is not left behind.
 */
@Service
class CitizenCardValidityService(
    private val documentService: DocumentService,
    private val documentRepository: DocumentRepository,
    private val athleteRepository: AthleteRepository,
    private val parentRepository: ParentRepository,
    private val coachRepository: CoachRepository,
    private val familyChangeLog: FamilyChangeLogService,
) {

    @Transactional
    fun confirmUpload(documentId: UUID, ccValidity: LocalDate?): DocumentResponse {
        if (ccValidity == null) return documentService.confirmUpload(documentId)
        val document = documentRepository.findById(documentId)
            .orElseThrow { NotFoundException(Messages.DOCUMENT_NOT_FOUND) }
        if (document.docType != DocumentType.CITIZEN_CARD || document.entityType !in CARD_OWNERS) {
            throw BadRequestException(Messages.CC_VALIDITY_NOT_A_CARD)
        }
        if (ccValidity.isBefore(LocalDate.now(BusinessTime.ZONE_ID))) {
            throw BadRequestException(Messages.CC_VALIDITY_PAST)
        }
        val confirmed = documentService.confirmUpload(documentId)
        setValidity(document.entityType, document.entityId, ccValidity)
        return confirmed
    }

    private fun setValidity(entityType: EntityType, entityId: UUID, ccValidity: LocalDate) {
        when (entityType) {
            EntityType.ATHLETE -> {
                val athlete = athleteRepository.findById(entityId)
                    .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(entityId)) }
                if (athlete.ccValidity == ccValidity) return
                val before = FamilyFields.of(athlete)
                athlete.ccValidity = ccValidity
                athlete.ccRenewalRequestedAt = null
                athleteRepository.save(athlete)
                familyChangeLog.recordEdit(
                    athlete.parent.id!!,
                    athlete.id,
                    ParentChangeActor.ADMIN,
                    before,
                    FamilyFields.of(athlete),
                )
            }
            EntityType.PARENT -> {
                val parent = parentRepository.findById(entityId)
                    .orElseThrow { NotFoundException(Messages.PARENT_NOT_FOUND.format(entityId)) }
                if (parent.ccValidity == ccValidity) return
                val before = FamilyFields.of(parent)
                parent.ccValidity = ccValidity
                parentRepository.save(parent)
                familyChangeLog.recordEdit(parent.id!!, null, ParentChangeActor.ADMIN, before, FamilyFields.of(parent))
            }
            EntityType.COACH -> {
                val coach = coachRepository.findById(entityId)
                    .orElseThrow { NotFoundException(Messages.COACH_NOT_FOUND.format(entityId)) }
                coach.ccValidity = ccValidity
                coachRepository.save(coach)
            }
            else -> throw BadRequestException(Messages.CC_VALIDITY_NOT_A_CARD)
        }
    }

    private companion object {
        val CARD_OWNERS = setOf(EntityType.ATHLETE, EntityType.PARENT, EntityType.COACH)
    }
}
