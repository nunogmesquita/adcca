package pt.adcca.service

import java.time.Instant
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.CoachProfileResponse
import pt.adcca.controller.dto.DocumentResponse
import pt.adcca.controller.dto.RequestCoachUploadRequest
import pt.adcca.controller.dto.UpdateCoachProfileRequest
import pt.adcca.controller.dto.UploadUrlResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.ForbiddenException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Coach
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.SportRepository
import pt.adcca.repository.TeamRepository

/** What a coach sees and edits about themselves, and the documents they upload for their profile. */
@Service
class CoachProfileService(
    private val coachRepository: CoachRepository,
    private val coachService: CoachService,
    private val documentService: DocumentService,
    private val sportRepository: SportRepository,
    private val teamRepository: TeamRepository,
    private val seasonRepository: SeasonRepository,
    private val citizenCardValidityService: CitizenCardValidityService,
) {

    /** The first time a coach opens their profile after signing in counts as activating the account. */
    @Transactional
    fun get(coachId: UUID): CoachProfileResponse {
        val coach = find(coachId)
        if (coach.activatedAt == null) {
            coach.activatedAt = now()
            coachRepository.save(coach)
        }
        return toResponse(coach)
    }

    @Transactional
    fun update(coachId: UUID, request: UpdateCoachProfileRequest): CoachProfileResponse {
        val coach = find(coachId)
        coachService.validateSports(request.sports)

        coach.fullName = request.fullName
        coach.syncNames()
        coach.birthDate = request.birthDate
        request.gender?.let { coach.gender = it }
        coach.phone = request.phone?.ifBlank { null }
        coach.nif = request.nif?.ifBlank { null }
        coach.cc = request.cc?.ifBlank { null }
        coach.ccValidity = request.ccValidity
        coach.iban = parseIban(request.iban)
        coach.address = request.address?.ifBlank { null }?.trim()
        coach.postalCode = request.postalCode?.ifBlank { null }
        coach.city = request.city?.ifBlank { null }?.trim()
        coach.profession = request.profession?.ifBlank { null }?.trim()
        coach.sports = request.sports ?: emptyList()
        coach.tptdNumber = request.tptdNumber?.ifBlank { null }?.trim()
        coach.tptdGrade = request.tptdGrade
        coach.tptdValidity = request.tptdValidity
        coach.uefaGrade = request.uefaGrade
        coachService.dropLicencesUnlessEligible(coach)
        coachService.dropSecurityDocumentsUnlessManager(coach)
        if (coach.activatedAt == null) coach.activatedAt = now()

        if (request.complete == true) {
            val missing = missingFields(coach)
            if (missing.isNotEmpty()) {
                throw BadRequestException(Messages.COACH_PROFILE_INCOMPLETE.format(missing.joinToString(", ")))
            }
            if (coach.profileCompletedAt == null) coach.profileCompletedAt = now()
        }
        return toResponse(coachRepository.save(coach))
    }

    fun requestUpload(coachId: UUID, request: RequestCoachUploadRequest): UploadUrlResponse =
        documentService.requestUpload(
            entityType = EntityType.COACH,
            entityId = find(coachId).id!!,
            docType = DocumentType.valueOf(request.docType),
            fileName = request.fileName,
            contentType = request.contentType,
            fileSize = request.fileSize,
        )

    /** Only the coach's own documents can be confirmed here; a new CC also sets its expiry date. */
    fun confirmUpload(coachId: UUID, documentId: UUID, ccValidity: LocalDate? = null): DocumentResponse {
        if (documentService.entityIdOf(documentId) != coachId) {
            throw ForbiddenException(Messages.COACH_DOCUMENT_NOT_YOURS)
        }
        return citizenCardValidityService.confirmUpload(documentId, ccValidity)
    }

    private fun teamSports(coach: Coach): List<String> =
        seasonRepository.findByIsActiveTrue()
            .map { teamRepository.findSportsByCoachIdAndSeason(coach.id!!, it.name).sorted() }
            .orElse(emptyList())

    private fun toResponse(coach: Coach): CoachProfileResponse {
        val full = coach.toResponse(documentService)
        val missing = missingFields(coach)
        return CoachProfileResponse(
            id = full.id,
            fullName = coach.fullName,
            email = coach.email,
            birthDate = full.birthDate,
            gender = coach.gender,
            phone = coach.phone,
            nif = coach.nif,
            cc = coach.cc,
            ccValidity = full.ccValidity,
            iban = coach.iban,
            address = coach.address,
            postalCode = coach.postalCode,
            city = coach.city,
            profession = coach.profession,
            sports = coach.sports,
            teamSports = teamSports(coach),
            availableSports = sportRepository.findAll().map { it.sport }.sorted(),
            tptdNumber = coach.tptdNumber,
            tptdGrade = coach.tptdGrade,
            tptdValidity = full.tptdValidity,
            uefaGrade = coach.uefaGrade,
            securityManager = coach.securityManager,
            photoUrl = full.photoUrl,
            documents = full.documents,
            profileComplete = coach.profileCompletedAt != null,
            missingFields = missing,
        )
    }

    /** The data the club needs before the welcome steps count as done. */
    private fun missingFields(coach: Coach): List<String> = buildList {
        if (coach.phone.isNullOrBlank()) add("phone")
        if (coach.birthDate == null) add("birthDate")
    }

    private fun find(id: UUID): Coach =
        coachRepository.findById(id).orElseThrow { NotFoundException(Messages.COACH_NOT_FOUND.format(id)) }

    private fun now(): Instant = Instant.now().truncatedTo(ChronoUnit.MICROS)
}
