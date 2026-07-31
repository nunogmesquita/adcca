package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AthleteDetailResponse
import pt.adcca.controller.dto.AthleteDocumentResponse
import pt.adcca.controller.dto.AthleteEnrollmentHistoryEntry
import pt.adcca.controller.dto.AthleteEnrollmentSelection
import pt.adcca.controller.dto.AthleteListResponse
import pt.adcca.controller.dto.AthleteParentResponse
import pt.adcca.controller.dto.AthleteSiblingResponse
import pt.adcca.controller.dto.UpdateAthleteRequest
import pt.adcca.error.NotFoundException
import pt.adcca.model.Athlete
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import java.util.UUID

@Service
class AthleteService(
    private val athleteRepository: AthleteRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val enrollmentSubmissionRepository: EnrollmentSubmissionRepository,
    private val parentRepository: ParentRepository,
    private val feeCalculationService: FeeCalculationService,
    private val settingsService: SettingsService,
    private val documentService: DocumentService,
) {

    @Transactional(readOnly = true)
    fun getAthletes(): List<AthleteListResponse> {
        val allAthletes = athleteRepository.findAll().toList()

        // Pre-compute combined sibling counts (implicit from same parent + explicit from join table)
        val siblingCounts = computeSiblingCounts(allAthletes)

        val settings = settingsService.getSettings()

        return allAthletes.map { athlete ->
            val athleteId = athlete.id!!
            val submissions = enrollmentSubmissionRepository.findByAthleteId(athleteId)
            val allEnrollments = submissions.flatMap { it.enrollments }
            val activeEnrollments = allEnrollments.filter { it.status.name == "ACTIVE" }
            val activeSports = activeEnrollments.map { it.activity.sport }.distinct()
            val futsalLevel = activeEnrollments
                .firstOrNull { it.activity.sport == "Futsal" }
                ?.activity?.level

            val siblingCount = siblingCounts[athleteId] ?: 0

            // Compute total monthly fee across active enrollments
            val enrollmentsFromRepo = enrollmentRepository.findByAthleteId(athleteId)
                .filter { it.status == EnrollmentStatus.ACTIVE }
            val activeEnrollmentCount = enrollmentsFromRepo.size
            val hasSibling = enrollmentsFromRepo.any { it.submission.hasSibling } ||
                athlete.siblings.isNotEmpty() ||
                (siblingCounts[athleteId] ?: 0) > 0
            val isCoachChild = enrollmentsFromRepo.any { it.submission.isCoachChild }

            val totalMonthlyFee = if (athlete.feeOverrideAmount != null) {
                athlete.feeOverrideAmount!!.toDouble()
            } else if (enrollmentsFromRepo.isEmpty()) {
                null
            } else {
                enrollmentsFromRepo.sumOf { enrollment ->
                    feeCalculationService.computeFeeBreakdown(
                        enrollment = enrollment,
                        settings = settings,
                        hasSibling = hasSibling,
                        isCoachChild = isCoachChild,
                        activeEnrollmentCount = activeEnrollmentCount,
                    ).totalMonthlyFee
                }.toDouble()
            }

            AthleteListResponse(
                id = athlete.id.toString(),
                name = athlete.name,
                birthDate = athlete.birthDate.toString(),
                gender = athlete.gender.name,
                schoolYear = athlete.schoolYear,
                phone = athlete.phone,
                isCaldinhasStudent = athlete.isCaldinhasStudent,
                parentName = athlete.parent.name,
                parentEmail = athlete.parent.email,
                enrollmentCount = allEnrollments.size,
                activeSports = activeSports,
                siblingCount = siblingCount,
                futsalLevel = futsalLevel,
                totalMonthlyFee = totalMonthlyFee,
            )
        }
    }

    @Transactional(readOnly = true)
    fun getAthleteById(id: UUID): AthleteDetailResponse {
        val athlete = athleteRepository.findById(id)
            .orElseThrow { NotFoundException("Atleta não encontrado: $id") }

        val athleteId = athlete.id!!
        val submissions = enrollmentSubmissionRepository.findByAthleteId(athleteId)
        val parent = athlete.parent
        val siblings = findSiblings(athlete)

        return AthleteDetailResponse(
            id = athlete.id.toString(),
            name = athlete.name,
            birthDate = athlete.birthDate.toString(),
            gender = athlete.gender.name,
            schoolYear = athlete.schoolYear,
            phone = athlete.phone,
            nif = athlete.nif,
            cc = athlete.cc,
            ccValidity = athlete.ccValidity?.toString(),
            niss = athlete.niss,
            healthNumber = athlete.healthNumber,
            address = athlete.address,
            zipCode = athlete.zipCode,
            city = athlete.city,
            height = athlete.height,
            weight = athlete.weight,
            isCaldinhasStudent = athlete.isCaldinhasStudent,
            parent = mapParentResponse(parent),
            siblings = siblings,
            enrollmentHistory = mapEnrollmentHistory(submissions),
            documents = mapDocuments(athleteId),
            photoUrl = getPhotoUrl(athleteId),
            createdAt = athlete.createdAt.toString(),
        )
    }

    private fun computeSiblingCounts(allAthletes: List<Athlete>): Map<UUID, Int> {
        val athletesByParent = allAthletes.groupBy { it.parent.id }
        return allAthletes.associate { athlete ->
            val implicit = (athletesByParent[athlete.parent.id] ?: emptyList())
                .filter { it.id != athlete.id }
                .map { it.id!! }
                .toSet()
            val explicit = athlete.siblings.map { s -> s.id!! }.toSet()
            athlete.id!! to (implicit + explicit).size
        }
    }

    private fun findSiblings(athlete: Athlete): List<AthleteSiblingResponse> {
        val explicit = athlete.siblings.map { it.id!! }.toSet()
        val implicit = athleteRepository.findByParentId(athlete.parent.id!!)
            .filter { it.id != athlete.id!! }
            .map { it.id!! }
        val allSiblingIds = explicit + implicit
        return athleteRepository.findAllById(allSiblingIds).map { sibling ->
            AthleteSiblingResponse(
                id = sibling.id.toString(),
                name = sibling.name,
                birthDate = sibling.birthDate.toString(),
                gender = sibling.gender.name,
                schoolYear = sibling.schoolYear,
            )
        }
    }

    @Transactional
    fun deleteAthlete(id: UUID) {
        if (!athleteRepository.existsById(id)) throw NotFoundException("Atleta não encontrado: $id")
        athleteRepository.deleteById(id)
    }

    @Transactional
    fun linkSibling(athleteId: UUID, siblingId: UUID): AthleteDetailResponse {
        if (athleteId == siblingId) {
            throw pt.adcca.error.BadRequestException(
                "Um atleta não pode ser irmão de si próprio",
            )
        }
        val athlete = athleteRepository.findById(athleteId)
            .orElseThrow { NotFoundException("Atleta não encontrado: $athleteId") }
        val sibling = athleteRepository.findById(siblingId)
            .orElseThrow { NotFoundException("Atleta não encontrado: $siblingId") }
        athlete.siblings.add(sibling)
        sibling.siblings.add(athlete)
        athleteRepository.save(athlete)
        athleteRepository.save(sibling)
        return getAthleteById(athleteId)
    }

    @Transactional
    fun unlinkSibling(athleteId: UUID, siblingId: UUID): AthleteDetailResponse {
        val athlete = athleteRepository.findById(athleteId)
            .orElseThrow { NotFoundException("Atleta não encontrado: $athleteId") }
        val sibling = athleteRepository.findById(siblingId)
            .orElseThrow { NotFoundException("Atleta não encontrado: $siblingId") }
        athlete.siblings.remove(sibling)
        sibling.siblings.remove(athlete)
        athleteRepository.save(athlete)
        athleteRepository.save(sibling)
        return getAthleteById(athleteId)
    }

    private fun mapParentResponse(parent: Parent): AthleteParentResponse {
        return AthleteParentResponse(
            id = parent.id.toString(),
            name = parent.name,
            email = parent.email,
            phone = parent.phone,
            nif = parent.nif,
            cc = parent.cc,
            ccValidity = parent.ccValidity?.toString(),
            relation = parent.relation.name,
            whatsAppConsent = parent.whatsAppConsent,
        )
    }

    private fun mapEnrollmentHistory(
        submissions: List<EnrollmentSubmission>,
    ): List<AthleteEnrollmentHistoryEntry> {
        return submissions.map { submission ->
            AthleteEnrollmentHistoryEntry(
                submissionId = submission.id.toString(),
                season = submission.season,
                selections = submission.enrollments.map { enrollment ->
                    AthleteEnrollmentSelection(
                        enrollmentId = enrollment.id.toString(),
                        activityId = enrollment.activity.id.toString(),
                        sport = enrollment.activity.sport,
                        level = enrollment.activity.level,
                        status = enrollment.status.name,
                    )
                },
                hasSibling = submission.hasSibling,
                isCoachChild = submission.isCoachChild,
                createdAt = submission.createdAt.toString(),
            )
        }
    }

    private fun mapDocuments(athleteId: UUID): List<AthleteDocumentResponse> {
        return documentService.getDocuments(EntityType.ATHLETE, athleteId).map { doc ->
            AthleteDocumentResponse(
                id = doc.id,
                docType = doc.docType,
                label = documentLabel(doc.docType),
                fileName = doc.fileName,
                contentType = doc.contentType,
                downloadUrl = doc.downloadUrl,
                uploadedAt = doc.uploadedAt,
            )
        }
    }

    private fun getPhotoUrl(athleteId: UUID): String? {
        return documentService.getDocuments(EntityType.ATHLETE, athleteId)
            .find { it.docType == DocumentType.PHOTO.name }
            ?.downloadUrl
    }

    private fun documentLabel(docType: String): String {
        return when (docType) {
            DocumentType.PHOTO.name -> "Fotografia"
            DocumentType.CITIZEN_CARD.name -> "Cartão de Cidadão"
            else -> docType
        }
    }

    @Transactional
    fun updateAthlete(id: UUID, request: UpdateAthleteRequest): AthleteDetailResponse {
        val athlete = athleteRepository.findById(id)
            .orElseThrow { NotFoundException("Atleta não encontrado: $id") }

        // Update athlete fields
        athlete.name = request.name.trim()
        athlete.birthDate = request.birthDate
        athlete.gender = Gender.valueOf(request.gender)
        athlete.schoolYear = request.schoolYear
        athlete.nif = request.nif?.ifBlank { null }
        athlete.cc = request.cc?.ifBlank { null }
        athlete.ccValidity = request.ccValidity
        athlete.niss = request.niss?.ifBlank { null }
        athlete.healthNumber = request.healthNumber?.ifBlank { null }
        athlete.address = request.address?.trim()?.ifBlank { null }
        athlete.zipCode = request.zipCode?.trim()?.ifBlank { null }
        athlete.city = request.city?.trim()?.ifBlank { null }
        athlete.phone = request.phone?.ifBlank { null }
        athlete.height = request.height
        athlete.weight = request.weight
        athlete.isCaldinhasStudent = request.isCaldinhasStudent
        athleteRepository.save(athlete)

        // Update parent
        val parent = athlete.parent
        parent.name = request.parent.name.trim()
        parent.email = request.parent.email.trim().lowercase()
        parent.phone = request.parent.phone?.ifBlank { null }
        parent.nif = request.parent.nif?.ifBlank { null }
        parent.cc = request.parent.cc?.ifBlank { null }
        parent.ccValidity = request.parent.ccValidity
        parent.relation = ParentRelation.valueOf(request.parent.relation)
        parent.whatsAppConsent = request.parent.whatsAppConsent
        parentRepository.save(parent)

        return getAthleteById(id)
    }

    @Transactional
    fun createAthlete(request: UpdateAthleteRequest): AthleteDetailResponse {
        // Create parent first
        val parent = Parent(
            name = request.parent.name.trim(),
            email = request.parent.email.trim().lowercase(),
            phone = request.parent.phone?.ifBlank { null },
            nif = request.parent.nif?.ifBlank { null },
            cc = request.parent.cc?.ifBlank { null },
            ccValidity = request.parent.ccValidity,
            relation = ParentRelation.valueOf(request.parent.relation),
            whatsAppConsent = request.parent.whatsAppConsent,
        )
        val savedParent = parentRepository.save(parent)

        // Create athlete
        val athlete = Athlete(
            name = request.name.trim(),
            birthDate = request.birthDate,
            gender = Gender.valueOf(request.gender),
            isCaldinhasStudent = request.isCaldinhasStudent,
            parent = savedParent,
        )
        athlete.schoolYear = request.schoolYear
        athlete.nif = request.nif?.ifBlank { null }
        athlete.cc = request.cc?.ifBlank { null }
        athlete.ccValidity = request.ccValidity
        athlete.niss = request.niss?.ifBlank { null }
        athlete.healthNumber = request.healthNumber?.ifBlank { null }
        athlete.address = request.address?.trim()?.ifBlank { null }
        athlete.zipCode = request.zipCode?.trim()?.ifBlank { null }
        athlete.city = request.city?.trim()?.ifBlank { null }
        athlete.phone = request.phone?.ifBlank { null }
        athlete.height = request.height
        athlete.weight = request.weight
        val savedAthlete = athleteRepository.save(athlete)

        return getAthleteById(savedAthlete.id!!)
    }
}
