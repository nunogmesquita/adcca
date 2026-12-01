package pt.adcca.service

import pt.adcca.model.ParentChangeActor
import pt.adcca.service.familychanges.FamilyChangeLogService
import pt.adcca.service.familychanges.FamilyFields

import java.math.BigDecimal
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.CoGuardedAthleteResponse
import pt.adcca.controller.dto.CreateParentRequest
import pt.adcca.controller.dto.ParentAthleteEnrollmentFeeResponse
import pt.adcca.controller.dto.ParentAthleteResponse
import pt.adcca.controller.dto.ParentDetailResponse
import pt.adcca.controller.dto.ParentDocumentResponse
import pt.adcca.controller.dto.ParentListResponse
import pt.adcca.controller.dto.ParentSearchAthleteResponse
import pt.adcca.controller.dto.ParentSearchResponse
import pt.adcca.controller.dto.UpdateParentRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Athlete
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.Parent
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteCoGuardianRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository

@Service
class ParentService(
    private val parentRepository: ParentRepository,
    private val athleteRepository: AthleteRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val enrollmentSubmissionRepository: EnrollmentSubmissionRepository,
    private val feeCalculationService: FeeCalculationService,
    private val coachChildRule: CoachChildRule,
    private val settingsService: SettingsService,
    private val documentService: DocumentService,
    private val pendingPurchases: PendingPurchases,
    private val familyChangeLog: FamilyChangeLogService,
    private val coGuardianRepository: AthleteCoGuardianRepository,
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
            updateParentFields(existing.get(), name, phone, nif, cc, ccValidity, relation, whatsAppConsent)
        } else {
            // Check if a soft-deleted parent exists with this email — restore it
            val softDeleted = parentRepository.findByEmailIncludingDeleted(normalizedEmail)
            if (softDeleted.isPresent && softDeleted.get().deletedAt != null) {
                val parent = softDeleted.get()
                parent.deletedAt = null
                updateParentFields(parent, name, phone, nif, cc, ccValidity, relation, whatsAppConsent)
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
    }

    /**
     * Parent lookup for the public sign-up forms, once the submitter proved they control
     * [verifiedEmail] (email OTP). An existing record is still never overwritten: only fields it
     * leaves blank are filled in, and differences are left for admins, who can edit the record. An
     * archived parent with this email is restored (a returning family); this is the only public
     * path that may do so, because the email is proven.
     */
    @Transactional
    fun findOrCreateForVerifiedSubmission(
        verifiedEmail: String,
        name: String,
        phone: String?,
        nif: String?,
        cc: String?,
        ccValidity: java.time.LocalDate?,
        relation: ParentRelation,
        whatsAppConsent: Boolean,
    ): Parent {
        val normalizedEmail = verifiedEmail.trim().lowercase()
        val existing = parentRepository.findByEmail(normalizedEmail).orElse(null)
            ?: parentRepository.findByEmailIncludingDeleted(normalizedEmail).orElse(null)
                ?.also {
                    // Back from the archive by signing up again: the bell tells the admin.
                    it.deletedAt = null
                    it.reactivatedAt = java.time.Instant.now()
                }
            ?: return parentRepository.save(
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

        if (existing.phone.isNullOrBlank()) existing.phone = phone?.ifBlank { null }
        if (existing.nif.isNullOrBlank()) existing.nif = nif?.ifBlank { null }
        if (existing.cc.isNullOrBlank()) {
            existing.cc = cc?.ifBlank { null }
            existing.ccValidity = ccValidity
        }
        return parentRepository.save(existing)
    }

    /**
     * The sign-up form asks for one address, the household's. A parent that has none yet takes it,
     * so it shows in their portal; an address already on file is never overwritten.
     */
    @Transactional
    fun fillBlankAddress(parent: Parent, address: String?, postalCode: String?, city: String?) {
        if (!parent.address.isNullOrBlank() || address.isNullOrBlank()) return
        parent.address = address.trim()
        parent.postalCode = postalCode?.trim()?.ifBlank { null }
        parent.city = city?.trim()?.ifBlank { null }
        parentRepository.save(parent)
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

    @Transactional(readOnly = true)
    fun getParents(
        includeDeleted: Boolean = false,
        season: String? = null,
        historical: Boolean = false,
        campOnly: Boolean = false,
    ): List<ParentListResponse> {
        val campOnlyIds = parentRepository.findCampOnlyIds().toSet()
        // Camp-only EEs are listed on their own (the "Só campos de férias" filter), not with the club's.
        val all = when {
            // The active season lists every current parent, with an enrollment in it yet or not.
            season != null && !historical && includeDeleted ->
                (parentRepository.findAllActive() + parentRepository.findAllBySeason(season))
                    .distinctBy { it.id }.sortedBy { it.name }
            season != null && !historical -> parentRepository.findAllActive()
            season != null && includeDeleted -> parentRepository.findAllBySeason(season)
            season != null -> parentRepository.findActiveBySeason(season)
            includeDeleted -> parentRepository.findAllIncludingDeleted()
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
                    computeAthleteTotalFee(
                        athleteId = athlete.id!!,
                        settings = settings,
                    )
                }
                if (total.compareTo(BigDecimal.ZERO) == 0) null else total.toDouble()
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
                deletedAt = parent.deletedAt?.toString(),
                address = parent.address,
                postalCode = parent.postalCode,
                city = parent.city,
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
    fun createParent(request: CreateParentRequest): ParentDetailResponse =
        mapToDetailResponse(createParentEntity(request))

    /** Creates a parent; refuses an email any parent already uses, archived ones included (it is unique). */
    @Transactional
    fun createParentEntity(request: CreateParentRequest): Parent {
        val normalizedEmail = request.email.trim().lowercase()

        if (parentRepository.findByEmailIncludingDeleted(normalizedEmail).isPresent) {
            throw BadRequestException(Messages.PARENT_EMAIL_EXISTS.format(normalizedEmail))
        }

        val parent = Parent(
            name = request.name.trim(),
            email = normalizedEmail,
            phone = request.phone?.ifBlank { null },
            nif = request.nif?.ifBlank { null },
            cc = request.cc?.ifBlank { null },
            ccValidity = request.ccValidity,
            address = request.address?.ifBlank { null },
            postalCode = request.postalCode?.ifBlank { null },
            city = request.city?.ifBlank { null },
            relation = ParentRelation.valueOf(request.relation),
            whatsAppConsent = request.whatsAppConsent,
        )

        return parentRepository.save(parent)
    }

    @Transactional
    fun updateParent(id: UUID, request: UpdateParentRequest): ParentDetailResponse {
        val parent = parentRepository.findActiveById(id)
            .orElseThrow { NotFoundException(Messages.PARENT_NOT_FOUND.format(id)) }

        val normalizedEmail = request.email.trim().lowercase()

        // Check email uniqueness if changed
        if (normalizedEmail != parent.email && parentRepository.findByEmail(normalizedEmail).isPresent) {
            throw BadRequestException(Messages.PARENT_EMAIL_EXISTS.format(normalizedEmail))
        }

        val before = FamilyFields.of(parent)
        ParentFieldUpdater.apply(parent, request)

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
        parent.deletedAt = java.time.Instant.now()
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

    private fun updateParentFields(
        parent: Parent,
        name: String,
        phone: String?,
        nif: String?,
        cc: String?,
        ccValidity: java.time.LocalDate?,
        relation: ParentRelation,
        whatsAppConsent: Boolean,
    ): Parent {
        parent.name = name.trim()
        parent.phone = phone
        parent.nif = nif?.ifBlank { null }
        parent.cc = cc?.ifBlank { null }
        parent.ccValidity = ccValidity
        parent.relation = relation
        parent.whatsAppConsent = whatsAppConsent
        return parentRepository.save(parent)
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

        val photos = documentService.getPhotoUrls(EntityType.ATHLETE, (active + archived).mapNotNull { it.id })
        val athleteResponses = active.map { athlete ->
            mapAthleteToDetailResponse(athlete = athlete, settings = settings).copy(photoUrl = photos[athlete.id])
        }

        return ParentDetailResponse(
            id = parent.id.toString(),
            name = parent.name,
            email = parent.email,
            phone = parent.phone,
            nif = parent.nif,
            cc = parent.cc,
            ccValidity = parent.ccValidity?.toString(),
            address = parent.address,
            postalCode = parent.postalCode,
            city = parent.city,
            relation = parent.relation.name,
            whatsAppConsent = parent.whatsAppConsent,
            isCoachChild = coachChildRule.applies(parent),
            athletes = athleteResponses,
            archivedAthletes = archived.map {
                mapAthleteToDetailResponse(athlete = it, settings = settings).copy(photoUrl = photos[it.id])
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
        settings: AssociationSettings,
    ): ParentAthleteResponse {
        val submissions = enrollmentSubmissionRepository.findByAthleteId(athlete.id!!)
        val activeEnrollments = submissions
            .flatMap { it.enrollments }
            .filter { it.status.name == "ACTIVE" }
        val activeSports = activeEnrollments.map { it.activity.sport }.distinct()

        val hasAthleteOverride = athlete.feeOverrideAmount != null

        // Use shared discount context resolution
        val discountContext = feeCalculationService.resolveDiscountContext(athlete, activeEnrollments)

        val enrollmentFees = activeEnrollments.map { enrollment ->
            val breakdown = feeCalculationService.computeFeeBreakdown(
                enrollment = enrollment,
                settings = settings,
                hasSibling = discountContext.hasSibling,
                isCoachChild = discountContext.isCoachChild,
                activeEnrollmentCount = discountContext.activeEnrollmentCount,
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
            if (fee.compareTo(BigDecimal.ZERO) == 0) null else fee.toDouble()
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
    ): BigDecimal {
        val athlete = athleteRepository.findById(athleteId).orElse(null)
            ?: return BigDecimal.ZERO
        return computeAthleteTotalFeeForAthlete(
            athlete = athlete,
            settings = settings,
        )
    }

    private fun computeAthleteTotalFeeForAthlete(
        athlete: Athlete,
        settings: AssociationSettings,
    ): BigDecimal {
        // Athlete-level override takes priority
        if (athlete.feeOverrideAmount != null) {
            return athlete.feeOverrideAmount!!
        }

        val enrollments = enrollmentRepository.findByAthleteId(athlete.id!!)
            .filter { it.status == EnrollmentStatus.ACTIVE }

        if (enrollments.isEmpty()) return BigDecimal.ZERO

        val context = feeCalculationService.resolveDiscountContext(athlete, enrollments)

        return enrollments.sumOf { enrollment ->
            feeCalculationService.computeFeeBreakdown(
                enrollment = enrollment,
                settings = settings,
                hasSibling = context.hasSibling,
                isCoachChild = context.isCoachChild,
                activeEnrollmentCount = context.activeEnrollmentCount,
            ).totalMonthlyFee
        }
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
