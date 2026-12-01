package pt.adcca.controller

import jakarta.validation.Valid
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestHeader
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.CreateFeriasDesportivasEditionRequest
import pt.adcca.controller.dto.CreateFeriasDesportivasEnrollmentRequest
import pt.adcca.controller.dto.DailyProgramResponse
import pt.adcca.controller.dto.DayTakenResponse
import pt.adcca.controller.dto.FeriasDesportivasEditionResponse
import pt.adcca.controller.dto.FeriasDesportivasEnrollmentResponse
import pt.adcca.controller.dto.HolidayResponse
import pt.adcca.controller.dto.PublicEditionEnrollmentResponse
import pt.adcca.controller.dto.PublicFeriasDesportivasEnrollmentRequest
import pt.adcca.controller.dto.SelectedTierResponse
import pt.adcca.controller.dto.UpdateFeriasDesportivasEditionRequest
import pt.adcca.controller.dto.UpdateFeriasDesportivasEnrollmentRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.FeriasDesportivasEdition
import pt.adcca.model.FeriasDesportivasEnrollment
import pt.adcca.model.FeriasDesportivasType
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.error.NotFoundException
import pt.adcca.service.DailyProgramInput
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.service.DocumentService
import pt.adcca.service.FeriasAvailability
import pt.adcca.service.AthleteEventService
import pt.adcca.service.ChildIdentity
import pt.adcca.service.FeriasBillingService
import pt.adcca.service.FeriasBookingResult
import pt.adcca.service.FeriasSiblingService
import pt.adcca.controller.dto.FeriasLinkSiblingsRequest
import pt.adcca.controller.dto.FeriasSiblingRef
import pt.adcca.controller.dto.PublicFeriasSibling
import pt.adcca.controller.dto.FeriasWaitingResponse
import pt.adcca.service.FeriasPaymentPreview
import pt.adcca.controller.dto.FeriasChangeRequest
import pt.adcca.controller.dto.FeriasPaymentPreviewResponse
import pt.adcca.controller.dto.FeriasRefundResponse
import pt.adcca.model.CampRefund
import pt.adcca.service.FeriasCalendar
import pt.adcca.service.FeriasDesportivasEditionService
import pt.adcca.service.FeriasDesportivasEnrollmentService
import pt.adcca.service.ParentService
import pt.adcca.service.ParentVerificationTokenService
import pt.adcca.service.PublicSubmitterResolver
import pt.adcca.service.identity.AthleteMatchService
import pt.adcca.service.identity.MatchTier
import pt.adcca.service.SeasonService

@RestController
@RequestMapping("/api/v1")
@Transactional(readOnly = true)
@Suppress("TooManyFunctions")
class FeriasDesportivasController(
    private val publicSubmitterResolver: PublicSubmitterResolver,
    private val editionService: FeriasDesportivasEditionService,
    private val enrollmentService: FeriasDesportivasEnrollmentService,
    private val seasonService: SeasonService,
    private val parentService: ParentService,
    private val athleteMatchService: AthleteMatchService,
    private val documentService: DocumentService,
    private val feriasAvailability: FeriasAvailability,
    private val athleteRepository: AthleteRepository,
    private val billingService: FeriasBillingService,
    private val siblingService: FeriasSiblingService,
    private val waitlistService: pt.adcca.service.FeriasWaitlistService,
) {

    // --- Admin: Editions ---

    @GetMapping("/admin/ferias-desportivas/editions")
    fun listEditions(
        @RequestParam(required = false) season: String?,
        @RequestParam(required = false) type: String?,
    ): List<FeriasDesportivasEditionResponse> {
        val editions = when {
            season != null && type != null -> editionService.listBySeasonAndType(
                season,
                FeriasDesportivasType.valueOf(type),
            )

            season != null -> editionService.listBySeason(season)
            else -> editionService.listAll()
        }
        return editions.map { it.toResponse() }
    }

    /** The national holidays on weekdays between [from] and [to], for the edition form's day list. */
    @GetMapping("/admin/ferias-desportivas/holidays")
    fun holidays(@RequestParam from: LocalDate, @RequestParam to: LocalDate): List<HolidayResponse> =
        FeriasCalendar.holidays(from, to).map { HolidayResponse(it.date.toString(), it.name) }

    @GetMapping("/admin/ferias-desportivas/editions/{id}")
    fun getEdition(@PathVariable id: UUID): FeriasDesportivasEditionResponse {
        return editionService.findById(id).toResponse()
    }

    @PostMapping("/admin/ferias-desportivas/editions")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    fun createEdition(
        @Valid @RequestBody request: CreateFeriasDesportivasEditionRequest,
    ): FeriasDesportivasEditionResponse {
        val edition = editionService.createEdition(
            name = request.name,
            type = FeriasDesportivasType.valueOf(request.type),
            startDate = request.startDate,
            endDate = request.endDate,
            season = request.season,
            observations = request.observations,
            maxCapacity = request.maxCapacity,
            pricePerDayAthlete = request.pricePerDayAthlete,
            pricePerDayNonAthlete = request.pricePerDayNonAthlete,
            pricePerWeekAthlete = request.pricePerWeekAthlete,
            pricePerWeekNonAthlete = request.pricePerWeekNonAthlete,
            pricePerEditionAthlete = request.pricePerEditionAthlete,
            pricePerEditionNonAthlete = request.pricePerEditionNonAthlete,
            dailyPrograms = request.dailyPrograms.orEmpty().map {
                DailyProgramInput(date = it.date, programName = it.programName, closed = it.closed)
            },
            waitlistEnabled = request.waitlistEnabled ?: false,
            siblingDiscountPercent = request.siblingDiscountPercent,
            educatorDiscountPercent = request.educatorDiscountPercent,
        )
        return edition.toResponse()
    }

    /** Removes the edition's poster (Cartaz) and its file. */
    @DeleteMapping("/admin/ferias-desportivas/editions/{id}/poster")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    fun deletePoster(@PathVariable id: UUID) {
        editionService.findById(id)
        documentService.deleteAllOf(EntityType.FERIAS_EDITION, id)
    }

    @PutMapping("/admin/ferias-desportivas/editions/{id}")
    @Transactional
    fun updateEdition(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateFeriasDesportivasEditionRequest,
    ): FeriasDesportivasEditionResponse {
        val edition = editionService.updateEdition(
            editionId = id,
            name = request.name,
            startDate = request.startDate,
            endDate = request.endDate,
            season = request.season,
            observations = request.observations,
            maxCapacity = request.maxCapacity,
            pricePerDayAthlete = request.pricePerDayAthlete,
            pricePerDayNonAthlete = request.pricePerDayNonAthlete,
            pricePerWeekAthlete = request.pricePerWeekAthlete,
            pricePerWeekNonAthlete = request.pricePerWeekNonAthlete,
            pricePerEditionAthlete = request.pricePerEditionAthlete,
            pricePerEditionNonAthlete = request.pricePerEditionNonAthlete,
            dailyPrograms = request.dailyPrograms.orEmpty().map {
                DailyProgramInput(date = it.date, programName = it.programName, closed = it.closed)
            },
            waitlistEnabled = request.waitlistEnabled,
            siblingDiscountPercent = request.siblingDiscountPercent,
            educatorDiscountPercent = request.educatorDiscountPercent,
        )
        return edition.toResponse()
    }

    @PutMapping("/admin/ferias-desportivas/editions/{id}/open")
    @Transactional
    fun openEdition(@PathVariable id: UUID): FeriasDesportivasEditionResponse {
        return editionService.openEdition(id).toResponse()
    }

    @PutMapping("/admin/ferias-desportivas/editions/{id}/close")
    @Transactional
    fun closeEdition(@PathVariable id: UUID): FeriasDesportivasEditionResponse {
        return editionService.closeEdition(id).toResponse()
    }

    @DeleteMapping("/admin/ferias-desportivas/editions/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    fun deleteEdition(@PathVariable id: UUID) {
        editionService.deleteEdition(id)
    }

    // --- Admin: Enrollments ---

    @GetMapping("/admin/ferias-desportivas/editions/{id}/enrollments")
    fun listEnrollmentsByEdition(@PathVariable id: UUID): List<FeriasDesportivasEnrollmentResponse> {
        return enrollmentService.listByEdition(id).map { it.toResponse() }
    }

    @GetMapping("/admin/ferias-desportivas/enrollments/{id}")
    fun getEnrollment(@PathVariable id: UUID): FeriasDesportivasEnrollmentResponse {
        return enrollmentService.findById(id).toResponse()
    }

    @PostMapping("/admin/ferias-desportivas/enrollments")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    fun createAdminEnrollment(
        @Valid @RequestBody request: CreateFeriasDesportivasEnrollmentRequest,
    ): FeriasDesportivasEnrollmentResponse {
        // An athlete is billed to their own guardian; anyone else to the EE typed in, never overwritten.
        val athlete = request.athleteId?.let { findAthlete(UUID.fromString(it)) }
        val parentId = athlete?.parent?.id ?: resolveParentId(
            request.parentId,
            request.parentName,
            request.parentEmail,
            request.parentPhone,
        )

        val result = performEnrollment(
            editionId = request.editionId,
            parentId = parentId,
            athleteId = request.athleteId,
            childName = request.childName,
            childBirthDate = request.childBirthDate,
            childNif = request.childNif,
            isAdccaAthlete = request.isAdccaAthlete,
            selectedDays = request.selectedDays,
            observations = request.observations,
            siblingDiscount = request.siblingDiscount,
            educatorChild = request.educatorChild,
        )
        return (result.confirmed ?: result.waitlisted!!).toResponse()
    }

    @PutMapping("/admin/ferias-desportivas/enrollments/{id}")
    @Transactional
    fun updateEnrollment(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateFeriasDesportivasEnrollmentRequest,
    ): FeriasDesportivasEnrollmentResponse {
        val enrollment = enrollmentService.updateEnrollment(
            enrollmentId = id,
            childName = request.childName,
            childBirthDate = request.childBirthDate,
            childNif = request.childNif,
            observations = request.observations,
        )
        return enrollment.toResponse()
    }

    /** What new days (and rate) would do to the booking's payments, before the admin confirms. */
    @PostMapping("/admin/ferias-desportivas/enrollments/{id}/changes/preview")
    fun previewChange(
        @PathVariable id: UUID,
        @Valid @RequestBody request: FeriasChangeRequest,
    ): FeriasPaymentPreviewResponse {
        val preview = enrollmentService.previewChange(id, request.selectedDays, request.isAdccaAthlete)
        return preview.payment.toResponse(preview.fullDays)
    }

    @PutMapping("/admin/ferias-desportivas/enrollments/{id}/changes")
    @Transactional
    fun applyChange(
        @PathVariable id: UUID,
        @Valid @RequestBody request: FeriasChangeRequest,
    ): FeriasDesportivasEnrollmentResponse =
        enrollmentService.applyChange(id, request.selectedDays, request.isAdccaAthlete).toResponse()

    @GetMapping("/admin/ferias-desportivas/enrollments/{id}/cancel/preview")
    fun previewCancel(@PathVariable id: UUID): FeriasPaymentPreviewResponse =
        enrollmentService.previewCancel(id).toResponse(emptyList())

    /** Bookings of the edition the admin may link this child with as siblings, the same EE's first. */
    @GetMapping("/admin/ferias-desportivas/enrollments/{id}/siblings/candidates")
    fun siblingCandidates(@PathVariable id: UUID): List<FeriasSiblingRef> =
        siblingService.candidates(id).map { it.booking.toSiblingRef().copy(linked = it.linked) }

    /** Links the child with these siblings: every one of them gets the edition's discount. */
    @PostMapping("/admin/ferias-desportivas/enrollments/{id}/siblings")
    @Transactional
    fun linkSiblings(
        @PathVariable id: UUID,
        @Valid @RequestBody request: FeriasLinkSiblingsRequest,
    ): FeriasDesportivasEnrollmentResponse {
        siblingService.link(id, request.siblingIds)
        return enrollmentService.findById(id).toResponse()
    }

    /** The sibling claim is turned down: the child pays the full price. */
    @PostMapping("/admin/ferias-desportivas/enrollments/{id}/siblings/reject")
    @Transactional
    fun rejectSiblings(@PathVariable id: UUID): FeriasDesportivasEnrollmentResponse {
        siblingService.reject(id)
        return enrollmentService.findById(id).toResponse()
    }

    /** The edition's waiting list, oldest first, with the places offered. */
    @GetMapping("/admin/ferias-desportivas/editions/{id}/waitlist")
    fun waitingList(@PathVariable id: UUID): List<FeriasWaitingResponse> =
        waitlistService.waitingList(id).map { (booking, offer) ->
            FeriasWaitingResponse(
                enrollmentId = booking.id.toString(),
                childName = booking.childName,
                parentName = booking.parent.name,
                days = booking.selectedDays,
                offerDays = offer?.days.orEmpty(),
                offerExpiresAt = offer?.expiresAt?.toString(),
                createdAt = booking.createdAt?.toString(),
            )
        }

    /** The admin confirms a waiting booking's days that have a place, ahead of the queue. */
    @PostMapping("/admin/ferias-desportivas/enrollments/{id}/waitlist/confirm")
    @Transactional
    fun confirmWaiting(@PathVariable id: UUID): FeriasDesportivasEnrollmentResponse =
        waitlistService.confirmDirectly(id).toResponse()

    /** The admin confirms a new child is an educator's: the discount stays. */
    @PostMapping("/admin/ferias-desportivas/enrollments/{id}/educator/confirm")
    @Transactional
    fun confirmEducator(@PathVariable id: UUID): FeriasDesportivasEnrollmentResponse {
        siblingService.confirmEducator(id)
        return enrollmentService.findById(id).toResponse()
    }

    /** The admin turns the educator claim down: the child pays without that discount. */
    @PostMapping("/admin/ferias-desportivas/enrollments/{id}/educator/reject")
    @Transactional
    fun rejectEducator(@PathVariable id: UUID): FeriasDesportivasEnrollmentResponse {
        siblingService.rejectEducator(id)
        return enrollmentService.findById(id).toResponse()
    }

    /** Refunds still to make by hand, all of them or one edition's. */
    @GetMapping("/admin/ferias-desportivas/refunds")
    fun pendingRefunds(@RequestParam(required = false) editionId: UUID?): List<FeriasRefundResponse> =
        billingService.pendingRefunds(editionId).map { it.toResponse() }

    @PutMapping("/admin/ferias-desportivas/refunds/{id}/done")
    @Transactional
    fun markRefunded(@PathVariable id: UUID): FeriasRefundResponse =
        billingService.markRefunded(id, AthleteEventService.currentActor()).toResponse()

    /** Bills again a booking whose billing failed (the bell lists them). */
    @PostMapping("/admin/ferias-desportivas/enrollments/{id}/bill")
    @Transactional
    fun billAgain(@PathVariable id: UUID): FeriasDesportivasEnrollmentResponse =
        enrollmentService.billAgain(id).toResponse()

    @PutMapping("/admin/ferias-desportivas/enrollments/{id}/cancel")
    @Transactional
    fun cancelEnrollment(@PathVariable id: UUID): FeriasDesportivasEnrollmentResponse {
        return enrollmentService.cancelEnrollment(id).toResponse()
    }

    @DeleteMapping("/admin/ferias-desportivas/enrollments/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    fun deleteEnrollment(@PathVariable id: UUID) {
        enrollmentService.deleteEnrollment(id)
    }

    // --- Public: Enrollment ---

    @PostMapping("/ferias-desportivas/enrollments")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    fun createEnrollment(
        @RequestHeader(ParentVerificationTokenService.HEADER, required = false) token: String?,
        @Valid @RequestBody request: PublicFeriasDesportivasEnrollmentRequest,
    ): PublicEditionEnrollmentResponse {
        val submitter = publicSubmitterResolver.resolve(
            verificationToken = token,
            athleteId = request.athleteId,
            parentName = request.parentName,
            parentEmail = request.parentEmail,
            parentPhone = request.parentPhone,
        )

        // A new child's NIF comes from the form; an existing athlete's from their record.
        if (submitter.athleteId == null && request.childNif.isNullOrBlank()) {
            throw BadRequestException(Messages.FERIAS_CHILD_NIF_REQUIRED)
        }
        // A "new" child whose NIF is an active athlete's must take the athlete path, where the
        // parent proves the link before the athlete rate applies.
        if (submitter.athleteId == null && isActiveAthleteNif(request.childNif)) {
            throw BadRequestException(Messages.FERIAS_CHILD_IS_ATHLETE)
        }

        val athlete = submitter.athleteId?.let { findAthlete(it) }
        refuseRepeatedChildren(request, athlete?.nif)
        val result = performEnrollment(
            editionId = request.editionId,
            parentId = submitter.parentId,
            athleteId = submitter.athleteId?.toString(),
            // An athlete's name and birth date are the club's, not what was typed (the age rule).
            childName = athlete?.name ?: request.childName,
            childBirthDate = athlete?.birthDate ?: request.childBirthDate,
            childNif = request.childNif,
            // The athlete rate is only for a current ADCCA athlete whose parent has verified; the form
            // can't claim it, and an archived athlete pays like anyone else.
            isAdccaAthlete = athlete != null && athlete.deletedAt == null,
            selectedDays = request.selectedDays,
            observations = request.observations,
            healthDeclared = request.healthDeclaration,
            fromPublicForm = true,
            // Siblings on the same form are linked here, with nothing for the admin to check.
            siblingDiscount = request.siblingDiscount && request.siblings.isNullOrEmpty(),
            educatorChild = request.educatorChild,
            announce = request.siblings.isNullOrEmpty(),
        )
        if (!request.siblings.isNullOrEmpty()) {
            val siblings = request.siblings.orEmpty().map { bookSibling(request, submitter.parentId, it) }
            enrollmentService.announceTogether(listOf(result) + siblings)
        }
        return result.toPublicResponse()
    }

    /**
     * Each child on the form must be a different child: a brother or sister can't have the first
     * child's (or another sibling's) NIF, or the same name and birth date. Checked before anything is
     * booked, since the same child would otherwise just have their days merged.
     */
    private fun refuseRepeatedChildren(request: PublicFeriasDesportivasEnrollmentRequest, athleteNif: String?) {
        val siblings = request.siblings.orEmpty()
        if (siblings.isEmpty()) return
        val nifs = listOfNotNull(request.childNif?.trim()?.ifBlank { null } ?: athleteNif) +
            siblings.map { it.childNif.trim() }
        val children = listOf(request.childName to request.childBirthDate) +
            siblings.map { it.childName to it.childBirthDate }
        val people = children.map { (name, birth) -> "${ChildIdentity.normalize(name)}|$birth" }
        if (nifs.size != nifs.toSet().size || people.size != people.toSet().size) {
            throw BadRequestException(Messages.FERIAS_SIBLING_REPEATED)
        }
    }

    /**
     * A brother or sister on the same form, billed to the same verified guardian. One who is already
     * that guardian's athlete (by NIF) is booked as the athlete; another guardian's athlete is refused.
     */
    private fun bookSibling(
        request: PublicFeriasDesportivasEnrollmentRequest,
        parentId: UUID,
        sibling: PublicFeriasSibling,
    ): FeriasBookingResult {
        val athlete = athleteMatchService.findMatches(cc = null, nif = sibling.childNif, name = null, birthDate = null)
            .filter { it.tier == MatchTier.CONFIDENT && it.athlete.deletedAt == null }
            .map { it.athlete }
            .firstOrNull()
        if (athlete != null && athlete.parent.id != parentId) {
            throw BadRequestException(
                Messages.FERIAS_CHILD_IS_ATHLETE,
            )
        }
        return performEnrollment(
            editionId = request.editionId,
            parentId = parentId,
            athleteId = athlete?.id?.toString(),
            childName = athlete?.name ?: sibling.childName,
            childBirthDate = athlete?.birthDate ?: sibling.childBirthDate,
            childNif = sibling.childNif,
            isAdccaAthlete = athlete != null,
            selectedDays = sibling.selectedDays,
            observations = null,
            healthDeclared = request.healthDeclaration,
            fromPublicForm = true,
            educatorChild = if (athlete != null) null else sibling.educatorChild,
            announce = false,
        )
    }

    // --- Public: Open editions ---

    @GetMapping("/ferias-desportivas/editions")
    fun listOpenEditions(): List<FeriasDesportivasEditionResponse> {
        return editionService.listOpen().map { it.toResponse() }
    }

    @GetMapping("/ferias-desportivas/editions/all")
    fun listAllEditionsForActiveSeason(): List<FeriasDesportivasEditionResponse> {
        val season = seasonService.getActiveSeason()
        return editionService.listBySeason(season.name).map { it.toResponse() }
    }

    // --- Helper Methods ---

    private fun findAthlete(id: UUID) =
        athleteRepository.findById(id).orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(id)) }

    private fun isActiveAthleteNif(nif: String?): Boolean =
        !nif.isNullOrBlank() &&
            athleteMatchService.findMatches(cc = null, nif = nif, name = null, birthDate = null)
                .any { it.tier == MatchTier.CONFIDENT && it.athlete.deletedAt == null }

    private fun performEnrollment(
        editionId: String,
        parentId: UUID,
        athleteId: String?,
        childName: String,
        childBirthDate: LocalDate,
        childNif: String?,
        isAdccaAthlete: Boolean,
        selectedDays: List<LocalDate>?,
        observations: String?,
        healthDeclared: Boolean = false,
        fromPublicForm: Boolean = false,
        siblingDiscount: Boolean = false,
        educatorChild: Boolean? = null,
        announce: Boolean = true,
    ): FeriasBookingResult {
        return enrollmentService.enrollWithDays(
            editionId = UUID.fromString(editionId),
            parentId = parentId,
            athleteId = athleteId?.let { UUID.fromString(it) },
            childName = childName,
            childBirthDate = childBirthDate,
            childNif = childNif,
            isAdccaAthlete = isAdccaAthlete,
            selectedDays = selectedDays.orEmpty(),
            observations = observations,
            healthDeclared = healthDeclared,
            fromPublicForm = fromPublicForm,
            siblingDiscount = siblingDiscount,
            educatorChild = educatorChild,
            announce = announce,
        )
    }

    private fun resolveParentId(
        parentId: String?,
        parentName: String?,
        parentEmail: String?,
        parentPhone: String?,
    ): UUID {
        if (!parentId.isNullOrBlank()) {
            return UUID.fromString(parentId)
        }
        val name = parentName
            ?: throw BadRequestException(Messages.PARENT_DATA_REQUIRED)
        val email = parentEmail
            ?: throw BadRequestException(Messages.PARENT_DATA_REQUIRED)
        // An EE who already exists is reused as they are: the admin form never overwrites their data.
        return parentService.findOrCreateForVerifiedSubmission(
            verifiedEmail = email,
            name = name,
            phone = parentPhone,
            nif = null,
            cc = null,
            ccValidity = null,
            relation = ParentRelation.OUTRO,
            whatsAppConsent = false,
        ).id!!
    }

    // --- Mappers ---

    private fun FeriasDesportivasEdition.toResponse(): FeriasDesportivasEditionResponse {
        val count = enrollmentService.countByEdition(id!!)
        return FeriasDesportivasEditionResponse(
            id = id.toString(),
            name = name,
            type = type.name,
            startDate = startDate.toString(),
            endDate = endDate.toString(),
            season = season,
            observations = observations,
            maxCapacity = maxCapacity,
            waitlistEnabled = waitlistEnabled,
            isOpen = isOpen,
            enrollmentCount = count,
            pricePerDayAthlete = pricePerDayAthlete,
            pricePerDayNonAthlete = pricePerDayNonAthlete,
            pricePerWeekAthlete = pricePerWeekAthlete,
            pricePerWeekNonAthlete = pricePerWeekNonAthlete,
            pricePerEditionAthlete = pricePerEditionAthlete,
            pricePerEditionNonAthlete = pricePerEditionNonAthlete,
            siblingDiscountPercent = siblingDiscountPercent,
            educatorDiscountPercent = educatorDiscountPercent,
            dailyPrograms = dailyPrograms.sortedBy { it.date }.map {
                DailyProgramResponse(
                    id = it.id.toString(),
                    date = it.date.toString(),
                    programName = it.programName,
                    closed = it.closed,
                )
            },
            days = feriasAvailability.takenByDay(id!!).toSortedMap()
                .map { (date, taken) -> DayTakenResponse(date.toString(), taken) },
            holidays = FeriasCalendar.holidays(this).map { HolidayResponse(it.date.toString(), it.name) },
            posterUrl = documentService
                .getNewestUrls(EntityType.FERIAS_EDITION, listOf(id!!), DocumentType.FERIAS_POSTER)[id],
            createdAt = createdAt?.toString(),
        )
    }

    private fun FeriasBookingResult.toPublicResponse(): PublicEditionEnrollmentResponse {
        val booking = confirmed ?: waitlisted!!
        return PublicEditionEnrollmentResponse(
            id = booking.id.toString(),
            editionName = booking.edition.name,
            childName = booking.childName,
            amount = confirmed?.totalAmount ?: BigDecimal.ZERO,
            billingMonth = booking.billingMonth,
            status = booking.status.name,
            waitlisted = confirmed == null,
            selectedDays = confirmed?.selectedDays.orEmpty(),
            waitlistedDays = waitlistedDays.map { it.toString() },
            merged = merged,
        )
    }

    private fun FeriasDesportivasEnrollment.toResponse(): FeriasDesportivasEnrollmentResponse {
        val payment = billingService.summary(this)
        return FeriasDesportivasEnrollmentResponse(
            id = id.toString(),
            editionId = edition.id.toString(),
            editionName = edition.name,
            parentId = parent.id.toString(),
            parentName = parent.name,
            parentEmail = parent.email,
            athleteId = athlete?.id?.toString(),
            childName = childName,
            childBirthDate = childBirthDate.toString(),
            childNif = childNif,
            isAdccaAthlete = isAdccaAthlete,
            selectedTiers = selectedTiers.map {
                SelectedTierResponse(
                    tierId = it.tierId,
                    label = it.label,
                    quantity = it.quantity,
                    unitPrice = it.unitPrice,
                )
            },
            selectedDays = selectedDays.orEmpty(),
            totalAmount = totalAmount,
            billingMonth = billingMonth,
            status = status.name,
            waitlisted = waitlisted,
            observations = observations,
            createdAt = createdAt?.toString(),
            paymentStatus = payment.status.name,
            amountPaid = payment.paid,
            amountDue = payment.due,
            refundPending = payment.refundPending,
            billingToSettle = payment.toSettle,
            siblingDiscount = siblingDiscount,
            discountPercent = discountPercent,
            grossAmount = grossAmount,
            siblingClaimStatus = siblingClaimStatus?.name,
            siblings = siblingGroupId
                ?.let { group -> enrollmentService.siblingsOf(this, group) }
                .orEmpty()
                .map { it.toSiblingRef() },
            educatorDiscount = educatorDiscount,
            educatorDiscountPercent = educatorDiscountPercent,
            educatorClaimStatus = educatorClaimStatus?.name,
        )
    }

    private fun FeriasDesportivasEnrollment.toSiblingRef() =
        FeriasSiblingRef(enrollmentId = id.toString(), childName = childName, parentName = parent.name)

    private fun FeriasPaymentPreview.toResponse(fullDays: List<LocalDate>) = FeriasPaymentPreviewResponse(
        oldTotal = oldTotal,
        newTotal = newTotal,
        paid = paid,
        unpaidBefore = unpaidBefore,
        unpaidAfter = unpaidAfter,
        newInvoice = newInvoice,
        refund = refund,
        fullDays = fullDays.map { it.toString() },
    )

    private fun CampRefund.toResponse(): FeriasRefundResponse {
        val enrollment = requireNotNull(feriasEnrollment) { "Refund $id is not for a Férias booking" }
        return toResponse(enrollment)
    }

    private fun CampRefund.toResponse(enrollment: FeriasDesportivasEnrollment) = FeriasRefundResponse(
        id = id.toString(),
        enrollmentId = enrollment.id.toString(),
        childName = enrollment.childName,
        parentName = enrollment.parent.name,
        editionName = enrollment.edition.name,
        amount = amount,
        reason = reason,
        createdAt = createdAt?.toString(),
        refundedAt = refundedAt?.toString(),
    )
}
