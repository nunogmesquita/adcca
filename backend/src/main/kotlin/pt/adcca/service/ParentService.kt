package pt.adcca.service

import java.math.BigDecimal
import java.time.Clock
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.CoGuardedAthleteResponse
import pt.adcca.controller.dto.ParentAthleteEnrollmentFeeResponse
import pt.adcca.controller.dto.ParentAthleteResponse
import pt.adcca.controller.dto.ParentDetailResponse
import pt.adcca.controller.dto.ParentDocumentResponse
import pt.adcca.controller.dto.ParentFields
import pt.adcca.controller.dto.ParentListResponse
import pt.adcca.controller.dto.ParentSearchAthleteResponse
import pt.adcca.controller.dto.ParentSearchResponse
import pt.adcca.controller.dto.SaveParentRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Athlete
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.Parent
import pt.adcca.model.ParentChangeActor
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.AthleteCoGuardianRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.findActiveName
import pt.adcca.service.cc.CcExpiryService
import pt.adcca.service.familychanges.FamilyChangeLogService
import pt.adcca.service.familychanges.FamilyFields
import pt.adcca.service.identity.setIdDocument

@Service
class ParentService(
    private val parentRepository: ParentRepository,
    private val athleteRepository: AthleteRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val monthlyFeeService: MonthlyFeeService,
    private val coachChildRule: CoachChildRule,
    private val settingsService: SettingsService,
    private val documentService: DocumentService,
    private val pendingPurchases: PendingPurchases,
    private val familyChangeLog: FamilyChangeLogService,
    private val coGuardianRepository: AthleteCoGuardianRepository,
    private val ccExpiryService: CcExpiryService,
    private val seasonRepository: SeasonRepository,
    private val clock: Clock,
) {

    /** The parent with this email, updated with [details]: created if new, brought back if archived. */
    @Transactional
    fun findOrCreate(email: String, details: ParentDetails): Parent {
        val normalizedEmail = email.trim().lowercase()
        val existing = parentRepository.findByEmail(normalizedEmail).orElse(null)
            ?: parentRepository.findByEmailIncludingDeleted(normalizedEmail).orElse(null)
                ?.also { it.deletedAt = null }
            ?: return parentRepository.save(details.newParent(normalizedEmail))

        details.applyTo(existing)
        return parentRepository.save(existing)
    }

    /**
     * Parent lookup for the public sign-up forms, once the submitter proved they control
     * [verifiedEmail] (email OTP). An existing record is still never overwritten: only fields it
     * leaves blank are filled in, and differences are left for admins, who can edit the record. An
     * archived parent with this email is restored (a returning family); this is the only public
     * path that may do so, because the email is proven.
     */
    @Transactional
    fun findOrCreateForVerifiedSubmission(verifiedEmail: String, details: ParentDetails): Parent {
        val normalizedEmail = verifiedEmail.trim().lowercase()
        val existing = parentRepository.findByEmail(normalizedEmail).orElse(null)
            ?: parentRepository.findByEmailIncludingDeleted(normalizedEmail).orElse(null)
                ?.also {
                    // Back from the archive by signing up again: the bell tells the admin.
                    it.deletedAt = null
                    it.reactivatedAt = clock.instant()
                }
            ?: return parentRepository.save(details.newParent(normalizedEmail))

        if (existing.phone.isNullOrBlank()) existing.phone = details.phone?.ifBlank { null }
        if (existing.nif.isNullOrBlank()) existing.nif = details.nif?.ifBlank { null }
        if (existing.cc.isNullOrBlank()) {
            existing.setIdDocument(details.idDocumentType, details.cc)
            existing.ccValidity = details.ccValidity
        }
        return parentRepository.save(existing)
    }

    /** Holds the family's record until the transaction ends, so changes to it run one after the other. */
    @Transactional
    fun lockFamily(parentId: UUID) {
        parentRepository.lockById(parentId)
    }

    @Transactional(readOnly = true)
    fun searchParents(query: String, includeDeleted: Boolean = false): List<ParentSearchResponse> {
        if (query.isBlank() || query.length < 2) return emptyList()
        // Every word of the query, in any order and without accents, in the name or the email.
        val words = NameSearch.words(query)
        val pool = if (includeDeleted) parentRepository.findAllIncludingDeleted() else parentRepository.findAllActive()
        val parents = pool.filter { NameSearch.matches(words, it.name, it.email) }.sortedBy { it.name }
        // Still found (picking them avoids a duplicate EE), but marked as known from the camps only.
        val campOnlyIds = parentRepository.findCampOnlyIds().toSet()
        val athletesByParent = athleteRepository.findByParentIdIn(parents.map { it.id!! }).groupBy { it.parent.id }
        val photos = documentService.getPhotoUrls(EntityType.ATHLETE, athletesByParent.values.flatten().map { it.id!! })

        return parents.map { parent ->
            val parentAthletes = currentAthletes(parent, athletesByParent[parent.id] ?: emptyList())
            ParentSearchResponse(
                id = parent.id.toString(),
                name = parent.name,
                email = parent.email,
                phone = parent.phone,
                relation = parent.relation.name,
                athleteNames = parentAthletes.map { it.name },
                campOnly = parent.id in campOnlyIds,
                athletes = parentAthletes.map {
                    ParentSearchAthleteResponse(
                        id = it.id.toString(),
                        name = it.name,
                        birthDate = it.birthDate.toString(),
                        photoUrl = photos[it.id],
                    )
                },
            )
        }
    }

    /**
     * The parents of [season], each with what their current athletes pay in it. As in the athletes list
     * ([AthleteService.getAthletes]), any season but the active one is history ([historical]).
     */
    @Transactional(readOnly = true)
    fun getParents(
        season: String,
        includeDeleted: Boolean = false,
        historical: Boolean = false,
        campOnly: Boolean = false,
    ): List<ParentListResponse> {
        val campOnlyIds = parentRepository.findCampOnlyIds().toSet()
        // Camp-only EEs are listed on their own (the "Só campos de férias" filter), not with the club's.
        val all = when {
            historical && includeDeleted -> parentRepository.findAllBySeason(season)
            historical -> parentRepository.findActiveBySeason(season)
            // The active season lists every current parent, with an enrollment in it yet or not, and with
            // the archived ones, all of them: one whose last athlete changed guardian has no sign-up in it.
            includeDeleted -> parentRepository.findAllNotErased()
            else -> parentRepository.findAllActive()
        }
        val parents = all.filter { (it.id in campOnlyIds) == campOnly }
        val athletesByParent = athleteRepository.findByParentIdIn(parents.map { it.id!! }).groupBy { it.parent.id }

        val settings = settingsService.getSettings()

        return parents.map { parent ->
            val parentAthletes = currentAthletes(parent, athletesByParent[parent.id] ?: emptyList())

            val totalMonthlyFee = if (parentAthletes.isEmpty()) {
                null
            } else {
                val total = parentAthletes.sumOf { athlete ->
                    monthlyFeeService.standardFee(athlete, season, settings).total
                }
                if (total.compareTo(BigDecimal.ZERO) == 0) null else total
            }

            ParentListResponse(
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
                athleteCount = parentAthletes.size,
                athleteNames = parentAthletes.map { it.name },
                athleteIds = parentAthletes.map { it.id.toString() },
                totalMonthlyFee = totalMonthlyFee,
                deletedAt = parent.deletedAt?.toString(),
                isCoachChild = coachChildRule.applies(parent),
                campOnly = parent.id in campOnlyIds,
            )
        }
    }

    @Transactional(readOnly = true)
    fun getParentById(id: UUID, includeDeleted: Boolean = false): ParentDetailResponse {
        val parent = if (includeDeleted) {
            parentRepository.findByIdIncludingDeleted(id)
        } else {
            parentRepository.findActiveById(id)
        }.orElseThrow { NotFoundException(Messages.PARENT_NOT_FOUND.format(id)) }

        return mapToDetailResponse(parent)
    }

    @Transactional
    fun createParent(request: SaveParentRequest): ParentDetailResponse =
        mapToDetailResponse(createParentEntity(request))

    /** Creates a parent; refuses an email any parent already uses, archived ones included (it is unique). */
    @Transactional
    fun createParentEntity(request: ParentFields): Parent {
        val normalizedEmail = request.email.trim().lowercase()

        if (parentRepository.findByEmailIncludingDeleted(normalizedEmail).isPresent) {
            throw BadRequestException(Messages.PARENT_EMAIL_EXISTS.format(normalizedEmail))
        }

        return parentRepository.save(request.toDetails().newParent(normalizedEmail))
    }

    @Transactional
    fun updateParent(id: UUID, request: SaveParentRequest): ParentDetailResponse {
        val parent = parentRepository.findActiveById(id)
            .orElseThrow { NotFoundException(Messages.PARENT_NOT_FOUND.format(id)) }

        val normalizedEmail = request.email.trim().lowercase()

        // Check email uniqueness if changed
        if (normalizedEmail != parent.email && parentRepository.findByEmail(normalizedEmail).isPresent) {
            throw BadRequestException(Messages.PARENT_EMAIL_EXISTS.format(normalizedEmail))
        }

        val before = FamilyFields.of(parent)
        request.applyTo(parent)

        val saved = parentRepository.save(parent)
        familyChangeLog.recordEdit(parent.id!!, null, ParentChangeActor.ADMIN, before, FamilyFields.of(parent))
        return mapToDetailResponse(saved)
    }

    /**
     * Archives a parent by hand. The parent follows its athletes (archived with the last one, see
     * [AthleteArchivingService]), so this is only allowed once none is active, and not while a camp
     * enrollment or equipment order is still in progress.
     */
    @Transactional
    fun softDeleteParent(id: UUID) {
        val parent = parentRepository.findByIdIncludingDeleted(id)
            .orElseThrow { NotFoundException(Messages.PARENT_NOT_FOUND.format(id)) }
        if (parent.deletedAt != null) throw BadRequestException(Messages.PARENT_ALREADY_DELETED)

        val activeAthletes = athleteRepository.findByParentId(id).filter { it.deletedAt == null }
        if (activeAthletes.isNotEmpty()) {
            throw ConflictException(
                Messages.PARENT_HAS_ACTIVE_ATHLETES.format(activeAthletes.joinToString { it.name }),
            )
        }
        val pending = pendingPurchases.ofParent(id)
        if (pending.isNotEmpty()) {
            throw ConflictException(
                Messages.PARENT_HAS_PENDING_PURCHASES.format(pending.joinToString()),
            )
        }
        parent.deletedAt = clock.instant()
        parentRepository.save(parent)
    }

    @Transactional
    fun restoreParent(id: UUID): ParentDetailResponse {
        val parent = parentRepository.findByIdIncludingDeleted(id)
            .orElseThrow { NotFoundException(Messages.PARENT_NOT_FOUND.format(id)) }
        if (parent.anonymizedAt != null) throw BadRequestException(Messages.PARENT_ERASED)
        if (parent.deletedAt == null) {
            throw BadRequestException(Messages.PARENT_NOT_DELETED.format(id))
        }
        parent.deletedAt = null
        val saved = parentRepository.save(parent)
        return mapToDetailResponse(saved)
    }

    /**
     * The athletes that describe the family now: the active ones. An archived parent has none left,
     * so its (archived) athletes are shown instead, to keep the archived list readable.
     */
    private fun currentAthletes(parent: Parent, athletes: List<Athlete>): List<Athlete> =
        if (parent.deletedAt != null) athletes else athletes.filter { it.deletedAt == null }

    private fun mapToDetailResponse(parent: Parent): ParentDetailResponse {
        val (active, archived) = athleteRepository.findByParentId(parent.id!!).partition { it.deletedAt == null }

        val settings = settingsService.getSettings()
        val season = seasonRepository.findActiveName()

        val photos = documentService.getPhotoUrls(EntityType.ATHLETE, (active + archived).mapNotNull { it.id })
        val athleteResponses = active.map { athlete ->
            mapAthleteToDetailResponse(athlete, season, settings).copy(photoUrl = photos[athlete.id])
        }

        return ParentDetailResponse(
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
            isCoachChild = coachChildRule.applies(parent),
            athletes = athleteResponses,
            archivedAthletes = archived.map {
                mapAthleteToDetailResponse(it, season, settings).copy(photoUrl = photos[it.id])
            },
            coGuardedAthletes = coGuardedAthletes(parent.id!!),
            documents = mapParentDocuments(parent.id!!),
            createdAt = parent.createdAt.toString(),
            deletedAt = parent.deletedAt?.toString(),
            anonymizedAt = parent.anonymizedAt?.toString(),
        )
    }

    /** The current athletes [parentId] co-guards, each with their main guardian. */
    private fun coGuardedAthletes(parentId: UUID): List<CoGuardedAthleteResponse> {
        val athletes = coGuardianRepository.findByParentId(parentId).map { it.athlete }
            .filter { it.deletedAt == null }
            .sortedBy { it.name }
        val photos = documentService.getPhotoUrls(EntityType.ATHLETE, athletes.mapNotNull { it.id })
        return athletes.map { athlete ->
            CoGuardedAthleteResponse(
                id = athlete.id.toString(),
                name = athlete.name,
                activeSports = enrollmentRepository.findByAthleteIdIn(listOf(athlete.id!!))
                    .filter { it.status == EnrollmentStatus.ACTIVE }
                    .map { it.activity.sport }
                    .distinct(),
                mainGuardianId = athlete.parent.id.toString(),
                mainGuardianName = athlete.parent.name,
                photoUrl = photos[athlete.id],
            )
        }
    }

    private fun mapAthleteToDetailResponse(
        athlete: Athlete,
        season: String?,
        settings: AssociationSettings,
    ): ParentAthleteResponse {
        // The active season's enrollments, as its invoices bill them, whichever submission they came from.
        val fee = monthlyFeeService.standardFee(athlete, season, settings)
        val activeSports = fee.activities.map { it.enrollment.activity.sport }.distinct()

        val hasAthleteOverride = athlete.feeOverrideAmount != null

        val enrollmentFees = fee.activities
            .map { (enrollment, breakdown) ->
                ParentAthleteEnrollmentFeeResponse(
                    enrollmentId = enrollment.id.toString(),
                    sport = enrollment.activity.sport,
                    level = enrollment.activity.level,
                    basePrice = breakdown.basePrice,
                    discounts = breakdown.discounts,
                    monthlyFee = breakdown.totalMonthlyFee,
                    isOverridden = breakdown.isOverridden,
                    overrideNote = breakdown.overrideNote,
                )
            }

        val totalMonthlyFee = fee.total.let { total ->
            if (total.compareTo(BigDecimal.ZERO) == 0) null else total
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
            ccValidity = athlete.ccValidity?.toString(),
            ccRenewalRequestedAt = athlete.ccRenewalRequestedAt?.toString(),
            ccStatus = ccExpiryService.statusFor(athlete.ccValidity)?.name,
        )
    }

    private fun mapParentDocuments(parentId: UUID): List<ParentDocumentResponse> {
        return documentService.getDocuments(EntityType.PARENT, parentId).map { doc ->
            ParentDocumentResponse(
                id = doc.id,
                docType = doc.docType,
                label = when (doc.docType) {
                    DocumentType.CITIZEN_CARD.name -> AthleteService.CC_DOCUMENT_TYPE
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
