package pt.adcca.service

import pt.adcca.model.ParentChangeActor
import pt.adcca.service.familychanges.FamilyChangeLogService
import pt.adcca.service.familychanges.FamilyFields

import java.time.Instant
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AthleteDetailResponse
import pt.adcca.controller.dto.AthleteDocumentResponse
import pt.adcca.controller.dto.AthleteEnrollmentHistoryEntry
import pt.adcca.controller.dto.AthleteEnrollmentSelection
import pt.adcca.controller.dto.AthleteListResponse
import pt.adcca.controller.dto.AthleteParentResponse
import pt.adcca.controller.dto.AthleteSearchResult
import pt.adcca.controller.dto.AthleteSiblingResponse
import pt.adcca.controller.dto.UpdateAthleteRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentOrigin
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.Gender
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.service.cc.CcExpiryService
import pt.adcca.service.identity.DuplicateCheck
import pt.adcca.service.identity.toIdentity

@Service
class AthleteService(
    private val athleteRepository: AthleteRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val enrollmentSubmissionRepository: EnrollmentSubmissionRepository,
    private val parentRepository: ParentRepository,
    private val parentService: ParentService,
    private val monthlyFeeService: MonthlyFeeService,
    private val coachChildRule: CoachChildRule,
    private val settingsService: SettingsService,
    private val documentService: DocumentService,
    private val duplicateCheck: DuplicateCheck,
    private val ccExpiryService: CcExpiryService,
    private val measurementService: AthleteMeasurementService,
    private val familyChangeLog: FamilyChangeLogService,
    private val imageConsentService: ImageConsentService,
    private val coachFamilyService: CoachFamilyService,
) {

    /**
     * Admin typeahead: active athletes whose name, or whose guardian's, holds every word of [query],
     * in any order. The ones found by their own name come first.
     */
    @Transactional(readOnly = true)
    fun searchByName(query: String): List<AthleteSearchResult> {
        val trimmed = query.trim()
        if (trimmed.length < MIN_SEARCH_LENGTH) return emptyList()
        val words = NameSearch.words(trimmed)
        val (byName, others) = athleteRepository.findAllActive().sortedBy { it.name }
            .partition { NameSearch.matches(words, it.name) }
        val byGuardian = others.asSequence().filter { NameSearch.matches(words, it.parent.name) }
        val found = (byName.asSequence() + byGuardian).take(MAX_SEARCH_RESULTS).toList()
        val photos = documentService.getPhotoUrls(EntityType.ATHLETE, found.map { it.id!! })
        return found.map {
            AthleteSearchResult(
                id = it.id.toString(),
                name = it.name,
                birthDate = it.birthDate,
                gender = it.gender,
                photoUrl = photos[it.id],
                parentName = it.parent.name,
            )
        }
    }

    /**
     * The athletes of [season], each with their sports and what they pay in it. The active season also
     * lists current athletes with no enrollment in it yet. A season other than the active one is
     * history ([historical]): it lists everyone enrolled in it, archived since or not, with what they
     * had in that season, not their state today.
     */
    @Transactional(readOnly = true)
    fun getAthletes(
        season: String,
        includeArchived: Boolean = false,
        historical: Boolean = false,
    ): List<AthleteListResponse> {
        val allAthletes = listAthletes(season, includeArchived || historical, historical)

        val siblingsByAthlete = computeSiblings(allAthletes)
        val coachChildByParent = mutableMapOf<UUID, Boolean>()

        val settings = settingsService.getSettings()
        val enrollmentsByAthlete = enrollmentRepository.findByAthleteIdIn(allAthletes.map { it.id!! })
            .groupBy { it.athlete.id!! }
        // With an activity in the season, or a place on its waiting list.
        val inSeason = enrollmentsByAthlete.filterValues { enrollments ->
            enrollments.filter { it.activity.season == season }
                .any { it.status == EnrollmentStatus.ACTIVE || it.status == EnrollmentStatus.WAITLISTED }
        }.keys
        val ccStatuses = ccExpiryService.findExpiring().associate { it.athlete.id!! to it.status.name }
        val photoUrls = documentService.getPhotoUrls(EntityType.ATHLETE, allAthletes.map { it.id!! })
        val documentTypes = documentService.getDocumentTypes(EntityType.ATHLETE, allAthletes.map { it.id!! })

        return allAthletes.map { athlete ->
            val athleteId = athlete.id!!
            val allEnrollments = enrollmentsByAthlete[athleteId].orEmpty()
            val seasonEnrollments = allEnrollments.filter { it.activity.season == season }
            val activeEnrollments = seasonEnrollments.filter { it.status == EnrollmentStatus.ACTIVE }
            val activeSports = activeEnrollments.map { it.activity.sport }.distinct()
            val futsalLevel = activeEnrollments
                .firstOrNull { it.activity.sport == "Futsal" }
                ?.activity?.level

            val siblings = siblingsByAthlete[athleteId].orEmpty()

            val discountContext = DiscountContext(
                activeEnrollmentCount = activeEnrollments.size,
                // As the invoices count them; a past season's list, archived since or not.
                hasSibling = siblings.any { it.id in inSeason && (historical || it.deletedAt == null) },
                isCoachChild = coachChildByParent.getOrPut(
                    athlete.parent.id!!,
                ) { coachChildRule.applies(athlete.parent) },
                isEducatorChild = athlete.isEducatorChild,
            )
            val totalMonthlyFee = monthlyFeeService.standardFee(athlete, activeEnrollments, settings, discountContext)
                .takeUnless { it.isEmpty }?.total

            AthleteListResponse(
                id = athlete.id.toString(),
                name = athlete.name,
                birthDate = athlete.birthDate.toString(),
                gender = athlete.gender.name,
                schoolYear = athlete.schoolYear,
                phone = athlete.phone,
                isCaldinhasStudent = athlete.isCaldinhasStudent,
                isEducatorChild = athlete.isEducatorChild,
                parentName = athlete.parent.name,
                parentEmail = athlete.parent.email,
                enrollmentCount = if (historical) seasonEnrollments.size else allEnrollments.size,
                activeSports = activeSports,
                siblingCount = siblings.size,
                futsalLevel = futsalLevel,
                totalMonthlyFee = totalMonthlyFee,
                status = deriveStatus(athlete, seasonEnrollments, ignoreArchive = historical),
                deletedAt = athlete.deletedAt?.toString(),
                ccStatus = ccStatuses[athleteId],
                photoUrl = photoUrls[athleteId],
            ).withRecordOf(athlete, siblings, documentTypes[athleteId].orEmpty())
        }
    }

    /** The rest of the athlete's record on a list row, for the export. */
    private fun AthleteListResponse.withRecordOf(
        athlete: Athlete,
        siblings: List<Athlete>,
        documentTypes: List<String>,
    ) =
        copy(
            nif = athlete.nif,
            cc = athlete.cc,
            idDocumentType = athlete.idDocumentType,
            ccValidity = athlete.ccValidity?.toString(),
            address = athlete.address,
            zipCode = athlete.zipCode,
            city = athlete.city,
            height = athlete.height,
            weight = athlete.weight,
            parentPhone = athlete.parent.phone,
            parentNif = athlete.parent.nif,
            siblingNames = siblings.map { it.name }.sorted(),
            documentTypes = documentTypes,
        )

    @Transactional(readOnly = true)
    fun getAthleteById(id: UUID): AthleteDetailResponse {
        val athlete = athleteRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(id)) }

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
            idDocumentType = athlete.idDocumentType,
            ccValidity = athlete.ccValidity?.toString(),
            ccRenewalRequestedAt = athlete.ccRenewalRequestedAt?.toString(),
            ccStatus = ccExpiryService.statusFor(athlete.ccValidity)?.name,
            address = athlete.address,
            zipCode = athlete.zipCode,
            city = athlete.city,
            height = athlete.height,
            weight = athlete.weight,
            isCaldinhasStudent = athlete.isCaldinhasStudent,
            isEducatorChild = athlete.isEducatorChild,
            parent = mapParentResponse(parent),
            siblings = siblings,
            enrollmentHistory = mapEnrollmentHistory(submissions),
            documents = mapDocuments(athleteId),
            photoUrl = getPhotoUrl(athleteId),
            createdAt = athlete.createdAt.toString(),
            deletedAt = athlete.deletedAt?.toString(),
            archivedReason = athlete.archivedReason?.name,
            anonymizedAt = athlete.anonymizedAt?.toString(),
            imageConsent = athlete.imageConsent,
            notes = athlete.notes,
        )
    }

    /** Each athlete's siblings: the same guardian's other athletes, plus the explicitly linked ones. */
    private fun computeSiblings(allAthletes: List<Athlete>): Map<UUID, List<Athlete>> {
        val athletesByParent = allAthletes.groupBy { it.parent.id }
        return allAthletes.associate { athlete ->
            val implicit = (athletesByParent[athlete.parent.id] ?: emptyList()).filter { it.id != athlete.id }
            athlete.id!! to (implicit + athlete.siblings).distinctBy { it.id }
        }
    }

    private fun listAthletes(season: String, includeArchived: Boolean, historical: Boolean): List<Athlete> = when {
        historical -> athleteRepository.findAllBySeason(season)
        // The active season lists every current athlete, enrolled in it yet or not, and with the archived
        // ones, all of them: someone archived without a sign-up in it would be in no list at all.
        includeArchived -> athleteRepository.findAllNotErased()
        else -> athleteRepository.findAllActive()
    }

    /**
     * ARCHIVED when soft-deleted (unless [ignoreArchive]: a past season shows what the athlete had
     * then); else ACTIVE / WAITLISTED / INACTIVE by enrollment state.
     */
    private fun deriveStatus(
        athlete: Athlete,
        enrollments: List<Enrollment>,
        ignoreArchive: Boolean = false,
    ): String = when {
        !ignoreArchive && athlete.deletedAt != null -> "ARCHIVED"
        enrollments.any { it.status == EnrollmentStatus.ACTIVE } -> "ACTIVE"
        enrollments.any { it.status == EnrollmentStatus.WAITLISTED } -> "WAITLISTED"
        else -> "INACTIVE"
    }

    private fun findSiblings(athlete: Athlete): List<AthleteSiblingResponse> {
        val explicit = athlete.siblings.map { it.id!! }.toSet()
        val implicit = athleteRepository.findByParentId(athlete.parent.id!!)
            .filter { it.id != athlete.id!! }
            .map { it.id!! }
        val allSiblingIds = explicit + implicit
        val photos = documentService.getPhotoUrls(EntityType.ATHLETE, allSiblingIds)
        return athleteRepository.findAllById(allSiblingIds).map { sibling ->
            AthleteSiblingResponse(
                id = sibling.id.toString(),
                name = sibling.name,
                birthDate = sibling.birthDate.toString(),
                gender = sibling.gender.name,
                schoolYear = sibling.schoolYear,
                photoUrl = photos[sibling.id],
            )
        }
    }

    @Transactional
    fun linkSibling(athleteId: UUID, siblingId: UUID): AthleteDetailResponse {
        if (athleteId == siblingId) {
            throw BadRequestException(Messages.ATHLETE_SELF_SIBLING)
        }
        val athlete = athleteRepository.findById(athleteId)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }
        val sibling = athleteRepository.findById(siblingId)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(siblingId)) }
        athlete.siblings.add(sibling)
        sibling.siblings.add(athlete)
        // Linking settles a parent's "tem irmãos" for both of them.
        athlete.siblingClaimPending = false
        sibling.siblingClaimPending = false
        athleteRepository.save(athlete)
        athleteRepository.save(sibling)
        return getAthleteById(athleteId)
    }

    @Transactional
    fun unlinkSibling(athleteId: UUID, siblingId: UUID): AthleteDetailResponse {
        val athlete = athleteRepository.findById(athleteId)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }
        val sibling = athleteRepository.findById(siblingId)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(siblingId)) }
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
            idDocumentType = parent.idDocumentType,
            ccValidity = parent.ccValidity?.toString(),
            relation = parent.relation.name,
            whatsAppConsent = parent.whatsAppConsent,
        )
    }

    /** The newest first, each with its activities by name. */
    private fun mapEnrollmentHistory(
        submissions: List<EnrollmentSubmission>,
    ): List<AthleteEnrollmentHistoryEntry> {
        val byName = compareBy<Enrollment>({ it.activity.sport }, { it.activity.level })
        return submissions.sortedByDescending { it.createdAt ?: Instant.EPOCH }.map { submission ->
            AthleteEnrollmentHistoryEntry(
                submissionId = submission.id.toString(),
                season = submission.season,
                selections = submission.enrollments.sortedWith(byName).map { enrollment ->
                    AthleteEnrollmentSelection(
                        enrollmentId = enrollment.id.toString(),
                        activityId = enrollment.activity.id.toString(),
                        sport = enrollment.activity.sport,
                        level = enrollment.activity.level,
                        status = enrollment.status.name,
                    )
                },
                isCoachChild = coachChildRule.applies(submission.parent),
                createdAt = submission.createdAt.toString(),
                observations = submission.observations,
                byClub = submission.origin == EnrollmentOrigin.CLUB,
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
            DocumentType.PHOTO.name -> PHOTO_DOCUMENT_TYPE
            DocumentType.CITIZEN_CARD.name -> CC_DOCUMENT_TYPE
            else -> docType
        }
    }

    @Transactional
    fun updateAthlete(id: UUID, request: UpdateAthleteRequest): AthleteDetailResponse {
        val athlete = athleteRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(id)) }

        val identityBefore = athlete.toIdentity()
        val before = FamilyFields.of(athlete)
        applyAthleteFields(athlete, request)
        athleteRepository.save(athlete)
        measurementService.reconcile(athlete)
        if (athlete.toIdentity() != identityBefore) duplicateCheck.afterCommit(id)
        familyChangeLog.recordEdit(athlete.parent.id!!, id, ParentChangeActor.ADMIN, before, FamilyFields.of(athlete))
        request.imageConsent?.let { imageConsentService.setByAdmin(athlete, it) }

        if (request.parent != null) {
            val parentBefore = FamilyFields.of(athlete.parent)
            request.parent!!.applyTo(athlete.parent)
            parentRepository.save(athlete.parent)
            familyChangeLog.recordEdit(
                athlete.parent.id!!,
                null,
                ParentChangeActor.ADMIN,
                parentBefore,
                FamilyFields.of(athlete.parent),
            )
        }

        return getAthleteById(id)
    }

    @Transactional
    fun updateNotes(id: UUID, notes: String?): AthleteDetailResponse {
        val athlete = athleteRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(id)) }
        if (athlete.anonymizedAt != null) throw BadRequestException(Messages.ATHLETE_ERASED)
        athlete.notes = notes.trimToNull()
        return getAthleteById(id)
    }

    @Transactional
    fun createAthlete(request: UpdateAthleteRequest): AthleteDetailResponse {
        val savedParent = if (request.parentId != null) {
            parentRepository.findById(request.parentId)
                .orElseThrow { NotFoundException(Messages.PARENT_NOT_FOUND.format(request.parentId)) }
        } else {
            val parentData = request.parent
                ?: throw BadRequestException(Messages.PARENT_DATA_REQUIRED)
            parentService.createParentEntity(parentData)
        }

        val athlete = Athlete(
            name = request.name.trim(),
            birthDate = request.birthDate,
            gender = Gender.valueOf(request.gender),
            parent = savedParent,
            imageConsent = request.imageConsent,
        )
        applyAthleteFields(athlete, request)
        val savedAthlete = athleteRepository.save(athlete)
        measurementService.reconcile(savedAthlete)
        duplicateCheck.afterCommit(savedAthlete.id!!)

        // Link siblings bidirectionally
        if (!request.siblingIds.isNullOrEmpty()) {
            for (siblingId in request.siblingIds) {
                if (siblingId == savedAthlete.id) continue
                val sibling = athleteRepository.findById(siblingId)
                    .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(siblingId)) }
                savedAthlete.siblings.add(sibling)
                sibling.siblings.add(savedAthlete)
                athleteRepository.save(sibling)
            }
            athleteRepository.save(savedAthlete)
        }

        request.coachId?.let { coachFamilyService.link(it, savedAthlete.id!!) }

        return getAthleteById(savedAthlete.id!!)
    }

    private fun applyAthleteFields(athlete: Athlete, request: UpdateAthleteRequest) {
        athlete.applyFieldsFrom(request)
    }

    companion object {
        const val PHOTO_DOCUMENT_TYPE = "Fotografia"
        const val CC_DOCUMENT_TYPE = "Cartão de Cidadão"
        const val TPTD_CERTIFICATE_DOCUMENT_TYPE = "Cédula de Treinador (TPTD)"
        const val UEFA_LICENSE_DOCUMENT_TYPE = "Licença UEFA"
        const val CRIMINAL_RECORD_DOCUMENT_TYPE = "Registo Criminal"
        const val PHYSIO_LICENCE_DOCUMENT_TYPE = "Cédula Profissional"
        const val LINK_DECLARATION_DOCUMENT_TYPE = "Declaração de Vínculo"
        const val SBV_DIPLOMA_DOCUMENT_TYPE = "Diploma SBV"
        const val SECURITY_COURSE_DOCUMENT_TYPE = "Curso de Gestor de Segurança"
        private const val MIN_SEARCH_LENGTH = 3
        private const val MAX_SEARCH_RESULTS = 10
    }
}
