package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.CreateParentRequest
import pt.adcca.controller.dto.ParentAthleteEnrollmentFeeResponse
import pt.adcca.controller.dto.ParentAthleteResponse
import pt.adcca.controller.dto.ParentDetailResponse
import pt.adcca.controller.dto.ParentDocumentResponse
import pt.adcca.controller.dto.ParentListResponse
import pt.adcca.controller.dto.UpdateParentRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
import pt.adcca.model.AssociationSettings
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.Parent
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import java.util.UUID

@Service
class ParentService(
    private val parentRepository: ParentRepository,
    private val athleteRepository: AthleteRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val enrollmentSubmissionRepository: EnrollmentSubmissionRepository,
    private val feeCalculationService: FeeCalculationService,
    private val settingsService: SettingsService,
    private val documentService: DocumentService,
) {

    @Transactional
    fun findOrCreate(
        email: String,
        name: String,
        phone: String?,
        nif: String?,
        cc: String?,
        ccValidity: java.time.LocalDate?,
        relation: ParentRelation,
        whatsAppConsent: Boolean,
    ): Parent {
        val normalizedEmail = email.trim().lowercase()
        val existing = parentRepository.findByEmail(normalizedEmail)

        return if (existing.isPresent) {
            val parent = existing.get()
            parent.name = name.trim()
            parent.phone = phone
            parent.nif = nif?.ifBlank { null }
            parent.cc = cc?.ifBlank { null }
            parent.ccValidity = ccValidity
            parent.relation = relation
            parent.whatsAppConsent = whatsAppConsent
            parentRepository.save(parent)
        } else {
            parentRepository.save(
                Parent(
                    name = name.trim(),
                    email = normalizedEmail,
                    phone = phone,
                    nif = nif?.ifBlank { null },
                    cc = cc?.ifBlank { null },
                    ccValidity = ccValidity,
                    relation = relation,
                    whatsAppConsent = whatsAppConsent,
                ),
            )
        }
    }

    @Transactional(readOnly = true)
    fun getParents(): List<ParentListResponse> {
        val parents = parentRepository.findAll()
        val allAthletes = athleteRepository.findAll()
        val athletesByParent = allAthletes.groupBy { it.parent.id }

        val settings = settingsService.getSettings()

        return parents.map { parent ->
            val parentAthletes = athletesByParent[parent.id] ?: emptyList()

            val totalMonthlyFee = if (parentAthletes.isEmpty()) {
                null
            } else {
                val total = parentAthletes.sumOf { athlete ->
                    computeAthleteTotalFee(
                        athleteId = athlete.id!!,
                        settings = settings,
                    )
                }
                if (total.compareTo(java.math.BigDecimal.ZERO) == 0) null else total.toDouble()
            }

            ParentListResponse(
                id = parent.id.toString(),
                name = parent.name,
                email = parent.email,
                phone = parent.phone,
                nif = parent.nif,
                cc = parent.cc,
                ccValidity = parent.ccValidity?.toString(),
                relation = parent.relation.name,
                whatsAppConsent = parent.whatsAppConsent,
                athleteCount = parentAthletes.size,
                athleteNames = parentAthletes.map { it.name },
                totalMonthlyFee = totalMonthlyFee,
            )
        }
    }

    @Transactional(readOnly = true)
    fun getParentById(id: UUID): ParentDetailResponse {
        val parent = parentRepository.findById(id)
            .orElseThrow { NotFoundException("Encarregado de educação não encontrado: $id") }

        return mapToDetailResponse(parent)
    }

    @Transactional
    fun createParent(request: CreateParentRequest): ParentDetailResponse {
        val normalizedEmail = request.email.trim().lowercase()

        if (parentRepository.findByEmail(normalizedEmail).isPresent) {
            throw BadRequestException("Já existe um encarregado com o email '$normalizedEmail'")
        }

        val parent = Parent(
            name = request.name.trim(),
            email = normalizedEmail,
            phone = request.phone?.ifBlank { null },
            nif = request.nif?.ifBlank { null },
            cc = request.cc?.ifBlank { null },
            ccValidity = request.ccValidity,
            relation = ParentRelation.valueOf(request.relation),
            whatsAppConsent = request.whatsAppConsent,
        )

        val saved = parentRepository.save(parent)
        return mapToDetailResponse(saved)
    }

    @Transactional
    fun updateParent(id: UUID, request: UpdateParentRequest): ParentDetailResponse {
        val parent = parentRepository.findById(id)
            .orElseThrow { NotFoundException("Encarregado de educação não encontrado: $id") }

        val normalizedEmail = request.email.trim().lowercase()

        // Check email uniqueness if changed
        if (normalizedEmail != parent.email && parentRepository.findByEmail(normalizedEmail).isPresent) {
            throw BadRequestException("Já existe um encarregado com o email '$normalizedEmail'")
        }

        parent.name = request.name.trim()
        parent.email = normalizedEmail
        parent.phone = request.phone?.ifBlank { null }
        parent.nif = request.nif?.ifBlank { null }
        parent.cc = request.cc?.ifBlank { null }
        parent.ccValidity = request.ccValidity
        parent.relation = ParentRelation.valueOf(request.relation)
        parent.whatsAppConsent = request.whatsAppConsent

        val saved = parentRepository.save(parent)
        return mapToDetailResponse(saved)
    }

    private fun mapToDetailResponse(parent: Parent): ParentDetailResponse {
        val athletes = athleteRepository.findByParentId(parent.id!!)

        val settings = settingsService.getSettings()

        val athleteResponses = athletes.map { athlete ->
            mapAthleteToDetailResponse(athlete = athlete, settings = settings)
        }

        return ParentDetailResponse(
            id = parent.id.toString(),
            name = parent.name,
            email = parent.email,
            phone = parent.phone,
            nif = parent.nif,
            cc = parent.cc,
            ccValidity = parent.ccValidity?.toString(),
            relation = parent.relation.name,
            whatsAppConsent = parent.whatsAppConsent,
            athletes = athleteResponses,
            documents = mapParentDocuments(parent.id!!),
            createdAt = parent.createdAt.toString(),
        )
    }

    private fun mapAthleteToDetailResponse(
        athlete: pt.adcca.model.Athlete,
        settings: AssociationSettings,
    ): ParentAthleteResponse {
        val submissions = enrollmentSubmissionRepository.findByAthleteId(athlete.id!!)
        val activeEnrollments = submissions
            .flatMap { it.enrollments }
            .filter { it.status.name == "ACTIVE" }
        val activeSports = activeEnrollments.map { it.activity.sport }.distinct()

        val hasAthleteOverride = athlete.feeOverrideAmount != null

        // Compute per-enrollment fee breakdowns
        val activeEnrollmentCount = activeEnrollments.size
        val hasSibling = activeEnrollments.any { it.submission.hasSibling } ||
            athlete.siblings.isNotEmpty() ||
            athleteRepository.findByParentId(athlete.parent.id!!).size > 1
        val isCoachChild = activeEnrollments.any { it.submission.isCoachChild }

        val enrollmentFees = activeEnrollments.map { enrollment ->
            val breakdown = feeCalculationService.computeFeeBreakdown(
                enrollment = enrollment,
                settings = settings,
                hasSibling = hasSibling,
                isCoachChild = isCoachChild,
                activeEnrollmentCount = activeEnrollmentCount,
            )
            ParentAthleteEnrollmentFeeResponse(
                enrollmentId = enrollment.id.toString(),
                sport = enrollment.activity.sport,
                level = enrollment.activity.level,
                basePrice = breakdown.basePrice.toDouble(),
                discounts = breakdown.discounts,
                monthlyFee = breakdown.totalMonthlyFee.toDouble(),
                isOverridden = breakdown.isOverridden,
                overrideNote = breakdown.overrideNote,
            )
        }

        val totalMonthlyFee = computeAthleteTotalFeeForAthlete(
            athlete = athlete,
            settings = settings,
        ).let { fee ->
            if (fee.compareTo(java.math.BigDecimal.ZERO) == 0) null else fee.toDouble()
        }

        return ParentAthleteResponse(
            id = athlete.id.toString(),
            name = athlete.name,
            birthDate = athlete.birthDate.toString(),
            gender = athlete.gender.name,
            schoolYear = athlete.schoolYear,
            activeSports = activeSports,
            totalMonthlyFee = totalMonthlyFee,
            hasAthleteOverride = hasAthleteOverride,
            enrollmentFees = enrollmentFees,
        )
    }

    private fun computeAthleteTotalFee(
        athleteId: UUID,
        settings: AssociationSettings,
    ): java.math.BigDecimal {
        val athlete = athleteRepository.findById(athleteId).orElse(null)
            ?: return java.math.BigDecimal.ZERO
        return computeAthleteTotalFeeForAthlete(
            athlete = athlete,
            settings = settings,
        )
    }

    private fun computeAthleteTotalFeeForAthlete(
        athlete: pt.adcca.model.Athlete,
        settings: AssociationSettings,
    ): java.math.BigDecimal {
        // Athlete-level override takes priority
        if (athlete.feeOverrideAmount != null) {
            return athlete.feeOverrideAmount!!
        }

        val enrollments = enrollmentRepository.findByAthleteId(athlete.id!!)
            .filter { it.status == EnrollmentStatus.ACTIVE }

        if (enrollments.isEmpty()) return java.math.BigDecimal.ZERO

        val activeEnrollmentCount = enrollments.size
        val hasSibling = enrollments.any { it.submission.hasSibling } ||
            athlete.siblings.isNotEmpty() ||
            athleteRepository.findByParentId(athlete.parent.id!!).size > 1
        val isCoachChild = enrollments.any { it.submission.isCoachChild }

        return enrollments.sumOf { enrollment ->
            feeCalculationService.computeFeeBreakdown(
                enrollment = enrollment,
                settings = settings,
                hasSibling = hasSibling,
                isCoachChild = isCoachChild,
                activeEnrollmentCount = activeEnrollmentCount,
            ).totalMonthlyFee
        }
    }

    private fun mapParentDocuments(parentId: UUID): List<ParentDocumentResponse> {
        return documentService.getDocuments(EntityType.PARENT, parentId).map { doc ->
            ParentDocumentResponse(
                id = doc.id,
                docType = doc.docType,
                label = when (doc.docType) {
                    DocumentType.CITIZEN_CARD.name -> "Cartão de Cidadão"
                    else -> doc.docType
                },
                fileName = doc.fileName,
                contentType = doc.contentType,
                downloadUrl = doc.downloadUrl,
                uploadedAt = doc.uploadedAt,
            )
        }
    }
}
