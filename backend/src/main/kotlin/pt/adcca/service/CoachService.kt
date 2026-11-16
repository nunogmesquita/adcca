package pt.adcca.service

import java.util.UUID
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.CoachDocumentResponse
import pt.adcca.controller.dto.CoachFieldsRequest
import pt.adcca.controller.dto.CoachResponse
import pt.adcca.controller.dto.CreateCoachRequest
import pt.adcca.controller.dto.StaffFunctionResponse
import pt.adcca.controller.dto.UpdateCoachRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Coach
import pt.adcca.model.CoachKind
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EquipmentOrderRepository
import pt.adcca.repository.SportRepository

@Service
class CoachService(
    private val coachRepository: CoachRepository,
    private val documentService: DocumentService,
    private val coachPaymentService: CoachPaymentService,
    private val sportRepository: SportRepository,
    private val coachAccountService: CoachAccountService,
    private val staffRoleService: CoachStaffRoleService,
    private val activityRepository: ActivityRepository,
    private val equipmentOrderRepository: EquipmentOrderRepository,
) {

    private val log = LoggerFactory.getLogger(CoachService::class.java)

    /** Everyone on the technical team, with their roles and which documents they have. */
    @Transactional(readOnly = true)
    fun listCoaches(): List<CoachResponse> {
        val coaches = coachRepository.findAll()
        val ids = coaches.map { it.id!! }
        val roles = staffRoleService.rolesOf(ids)
        val documentTypes = documentService.getDocumentTypes(EntityType.COACH, ids)
        val photoUrls = documentService.getPhotoUrls(EntityType.COACH, ids)
        return coaches.map {
            it.toBaseResponse().copy(
                staffRoles = roles[it.id].orEmpty(),
                documentTypes = documentTypes[it.id].orEmpty(),
                photoUrl = photoUrls[it.id],
            )
        }
    }

    @Transactional(readOnly = true)
    fun getCoachById(id: UUID): CoachResponse {
        val coach = coachRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.COACH_NOT_FOUND.format(id)) }
        return coach.toResponse(documentService, staffRoleService.rolesOf(id))
    }

    @Transactional
    fun createCoach(request: CreateCoachRequest): CoachResponse {
        validateName(request)
        if (request.gender == null) throw BadRequestException(Messages.GENDER_REQUIRED)
        validateSports(request.sports)
        validateEmailFree(request.email, null)
        val kind = request.kind ?: CoachKind.COACH
        if (kind == CoachKind.STAFF) staffRoleService.validated(request.staffRoles)
        val coach = Coach(name = "", kind = kind)
        coach.applyFieldsFrom(request)
        val saved = coachRepository.save(coach)
        if (kind == CoachKind.STAFF) staffRoleService.replace(saved, request.staffRoles)
        dropLicencesUnlessEligible(saved)
        coachPaymentService.syncMonthlyTemplate(saved)
        return saved.toResponse(documentService, staffRoleService.rolesOf(saved.id!!))
    }

    @Transactional
    fun updateCoach(id: UUID, request: UpdateCoachRequest): CoachResponse {
        val coach = coachRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.COACH_NOT_FOUND.format(id)) }
        validateName(request)
        validateSports(request.sports)
        validateEmailFree(request.email, id)
        val kindChanged = request.kind != null && request.kind != coach.kind
        if (kindChanged) changeKind(coach, request.kind, request)
        coachAccountService.onEmailChanged(coach, request.email)
        coach.applyFieldsFrom(request)
        val saved = coachRepository.save(coach)
        if (coach.kind == CoachKind.STAFF && !kindChanged && request.staffRoles != null) {
            staffRoleService.replace(saved, request.staffRoles)
        }
        dropLicencesUnlessEligible(saved)
        dropSecurityDocumentsUnlessManager(saved)
        coachPaymentService.syncMonthlyTemplate(saved)
        return saved.toResponse(documentService, staffRoleService.rolesOf(saved.id!!))
    }

    /**
     * COACH to STAFF takes the login away, so it needs roles, and is refused while the person is the
     * head coach of an activity. STAFF to COACH makes them invitable, with no automatic invite.
     */
    private fun changeKind(coach: Coach, newKind: CoachKind, request: UpdateCoachRequest) {
        if (newKind == CoachKind.STAFF) {
            if (activityRepository.existsByCoachId(coach.id!!)) {
                throw ConflictException(Messages.COACH_IS_HEAD_COACH.format(coach.name))
            }
            staffRoleService.replace(coach, request.staffRoles)
            coachAccountService.releaseForStaff(coach)
        } else {
            staffRoleService.clear(coach)
        }
        coach.kind = newKind
    }

    private fun validateName(request: CoachFieldsRequest) {
        if (request.fullName.isNullOrBlank()) {
            throw BadRequestException(Messages.NAME_REQUIRED)
        }
    }

    /** Emails are logins, so two coaches can't share one (compared ignoring case). */
    private fun validateEmailFree(email: String?, ownId: UUID?) {
        val normalized = email?.trim()?.ifBlank { null } ?: return
        val taken = if (ownId == null) {
            coachRepository.existsByEmailIgnoreCase(normalized)
        } else {
            coachRepository.existsByEmailIgnoreCaseAndIdNot(normalized, ownId)
        }
        if (taken) throw ConflictException(Messages.COACH_EMAIL_TAKEN)
    }

    /**
     * Licences are for futsal coaches only. Staff, or a coach without Futsal, keeps no licence data,
     * and their licence documents are deleted (database and storage).
     */
    fun dropLicencesUnlessEligible(coach: Coach) {
        if (SportRules.hasLicences(coach.kind, coach.sports)) return
        coach.tptdNumber = null
        coach.tptdGrade = null
        coach.tptdValidity = null
        coach.uefaGrade = null
        val licenceDocuments = setOf(
            DocumentType.TPTD_CERTIFICATE.name,
            DocumentType.UEFA_LICENSE.name,
            DocumentType.LINK_DECLARATION.name,
        )
        documentService.getDocuments(EntityType.COACH, coach.id!!)
            .filter { it.docType in licenceDocuments }
            .forEach { documentService.deleteDocument(UUID.fromString(it.id)) }
    }

    /** Only a Gestor de Segurança keeps the SBV diploma and the course (database and storage). */
    fun dropSecurityDocumentsUnlessManager(coach: Coach) {
        if (coach.securityManager) return
        val securityDocuments = setOf(DocumentType.SBV_DIPLOMA.name, DocumentType.SECURITY_COURSE.name)
        documentService.getDocuments(EntityType.COACH, coach.id!!)
            .filter { it.docType in securityDocuments }
            .forEach { documentService.deleteDocument(UUID.fromString(it.id)) }
    }

    /** Every declared sport must exist in the sports table. */
    fun validateSports(sports: List<String>?) {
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
        val coach = coachRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.COACH_NOT_FOUND.format(id)) }
        refuseWhileInUse(id)
        coachPaymentService.closeForDeletion(coach)
        documentService.getDocuments(EntityType.COACH, id).forEach { doc ->
            runAfterCommit { documentService.deleteDocumentAfterOwnerCommit(UUID.fromString(doc.id)) }
        }
        coachRepository.delete(coach)
        // Cognito is told only once the coach is really gone, so a rollback never leaves a coach
        // with their login taken away.
        runAfterCommit { releaseLoginAfterDeletion(coach) }
    }

    private fun releaseLoginAfterDeletion(coach: Coach) {
        try {
            coachAccountService.releaseForDeletion(coach)
        } catch (@Suppress("TooGenericExceptionCaught") e: Exception) {
            log.error(
                "Coach {} was deleted but their login could not be released; remove it by hand",
                maskEmail(coach.email),
                e,
            )
        }
    }

    /**
     * Only the activities a coach leads and the equipment orders they placed stop a deletion: every
     * other link (team staff, seasons, payments) is cut or kept without them. The refusal names
     * what is in the way, so the admin knows what to change.
     */
    private fun refuseWhileInUse(id: UUID) {
        val activities = activityRepository.findByCoachId(id)
        val orders = equipmentOrderRepository.findByCoachId(id)
        val reasons = listOfNotNull(
            activities.takeIf { it.isNotEmpty() }?.let {
                Messages.COACH_IN_USE_ACTIVITIES.format(listed(it.map { a -> "${a.sport} ${a.level} (${a.season})" }))
            },
            orders.takeIf { it.isNotEmpty() }?.let {
                Messages.COACH_IN_USE_ORDERS.format(listed(it.map { o -> o.billingMonth }))
            },
        )
        if (reasons.isNotEmpty()) throw ConflictException(Messages.COACH_IN_USE.format(reasons.joinToString(" e ")))
    }

    private fun listed(names: List<String>): String {
        val shown = names.take(MAX_LISTED_IN_REFUSAL).joinToString(", ")
        val more = names.size - MAX_LISTED_IN_REFUSAL
        return if (more > 0) "$shown e mais $more" else shown
    }

    private companion object {
        const val MAX_LISTED_IN_REFUSAL = 5
    }
}

internal fun Coach.toResponse(
    documentService: DocumentService,
    staffRoles: List<StaffFunctionResponse> = emptyList(),
): CoachResponse {
    val docs = documentService.getDocuments(EntityType.COACH, id!!)
    return toBaseResponse().copy(
        staffRoles = staffRoles,
        documents = docs.map { doc ->
            CoachDocumentResponse(
                id = doc.id,
                docType = doc.docType,
                label = when (doc.docType) {
                    DocumentType.PHOTO.name -> AthleteService.PHOTO_DOCUMENT_TYPE
                    DocumentType.CITIZEN_CARD.name -> AthleteService.CC_DOCUMENT_TYPE
                    DocumentType.TPTD_CERTIFICATE.name -> AthleteService.TPTD_CERTIFICATE_DOCUMENT_TYPE
                    DocumentType.UEFA_LICENSE.name -> AthleteService.UEFA_LICENSE_DOCUMENT_TYPE
                    DocumentType.CRIMINAL_RECORD.name -> AthleteService.CRIMINAL_RECORD_DOCUMENT_TYPE
                    DocumentType.LINK_DECLARATION.name -> AthleteService.LINK_DECLARATION_DOCUMENT_TYPE
                    DocumentType.SBV_DIPLOMA.name -> AthleteService.SBV_DIPLOMA_DOCUMENT_TYPE
                    DocumentType.SECURITY_COURSE.name -> AthleteService.SECURITY_COURSE_DOCUMENT_TYPE
                    DocumentType.PHYSIO_LICENCE.name -> AthleteService.PHYSIO_LICENCE_DOCUMENT_TYPE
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

/** Everything about a coach that needs no document lookups. */
internal fun Coach.toBaseResponse() = CoachResponse(
    id = id.toString(),
    name = name,
    fullName = fullName,
    kind = kind,
    active = active,
    accountStatus = accountStatus(),
    birthDate = birthDate?.toString(),
    gender = gender,
    sports = sports,
    phone = phone,
    email = email,
    nif = nif,
    cc = cc,
    ccValidity = ccValidity?.toString(),
    iban = iban,
    tptdNumber = tptdNumber,
    tptdGrade = tptdGrade,
    tptdValidity = tptdValidity?.toString(),
    uefaGrade = uefaGrade,
    address = address,
    postalCode = postalCode,
    city = city,
    profession = profession,
    securityManager = securityManager,
    monthlyPayment = monthlyPayment,
    hasAccount = cognitoSub != null,
)
