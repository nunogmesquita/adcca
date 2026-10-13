package pt.adcca.controller

import jakarta.validation.Valid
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
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.CreateFeriasDesportivasEditionRequest
import pt.adcca.controller.dto.CreateFeriasDesportivasEnrollmentRequest
import pt.adcca.controller.dto.DailyProgramResponse
import pt.adcca.controller.dto.FeriasDesportivasEditionResponse
import pt.adcca.controller.dto.FeriasDesportivasEnrollmentResponse
import pt.adcca.controller.dto.PriceTierResponse
import pt.adcca.controller.dto.PublicFeriasDesportivasEnrollmentRequest
import pt.adcca.controller.dto.SelectedTierResponse
import pt.adcca.controller.dto.TierSelectionDto
import pt.adcca.controller.dto.UpdateFeriasDesportivasEditionRequest
import pt.adcca.controller.dto.UpdateFeriasDesportivasEnrollmentRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.FeriasDesportivasEdition
import pt.adcca.model.FeriasDesportivasEnrollment
import pt.adcca.model.FeriasDesportivasType
import pt.adcca.model.PriceTierUnit
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.service.DailyProgramInput
import pt.adcca.service.FeriasDesportivasEditionService
import pt.adcca.service.FeriasDesportivasEnrollmentService
import pt.adcca.service.ParentService
import pt.adcca.service.PriceTierInput
import pt.adcca.service.SeasonService
import pt.adcca.service.TierSelection

@RestController
@RequestMapping("/api/v1")
@Transactional(readOnly = true)
@Suppress("TooManyFunctions")
class FeriasDesportivasController(
    private val editionService: FeriasDesportivasEditionService,
    private val enrollmentService: FeriasDesportivasEnrollmentService,
    private val seasonService: SeasonService,
    private val parentService: ParentService,
    private val athleteRepository: AthleteRepository,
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
            tiers = request.tiers.map {
                PriceTierInput(
                    label = it.label,
                    priceAthlete = it.priceAthlete,
                    priceNonAthlete = it.priceNonAthlete,
                    unit = PriceTierUnit.valueOf(it.unit),
                )
            },
            pricePerDayAthlete = request.pricePerDayAthlete,
            pricePerDayNonAthlete = request.pricePerDayNonAthlete,
            pricePerWeekAthlete = request.pricePerWeekAthlete,
            pricePerWeekNonAthlete = request.pricePerWeekNonAthlete,
            dailyPrograms = request.dailyPrograms.orEmpty().map {
                DailyProgramInput(date = it.date, programName = it.programName)
            },
            waitlistEnabled = request.waitlistEnabled ?: false,
        )
        return edition.toResponse()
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
            tiers = request.tiers.map {
                PriceTierInput(
                    label = it.label,
                    priceAthlete = it.priceAthlete,
                    priceNonAthlete = it.priceNonAthlete,
                    unit = PriceTierUnit.valueOf(it.unit),
                )
            },
            pricePerDayAthlete = request.pricePerDayAthlete,
            pricePerDayNonAthlete = request.pricePerDayNonAthlete,
            pricePerWeekAthlete = request.pricePerWeekAthlete,
            pricePerWeekNonAthlete = request.pricePerWeekNonAthlete,
            dailyPrograms = request.dailyPrograms.orEmpty().map {
                DailyProgramInput(date = it.date, programName = it.programName)
            },
            waitlistEnabled = request.waitlistEnabled ?: false,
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
        val parentId = resolveParentId(
            request.parentId,
            request.parentName,
            request.parentEmail,
            request.parentPhone,
        )

        return performEnrollment(
            editionId = request.editionId,
            parentId = parentId,
            athleteId = request.athleteId,
            childName = request.childName,
            childBirthDate = request.childBirthDate,
            isAdccaAthlete = request.isAdccaAthlete,
            selectedDays = request.selectedDays,
            selectedTiers = request.selectedTiers,
            observations = request.observations,
        ).toResponse()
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
            isAdccaAthlete = request.isAdccaAthlete,
            observations = request.observations,
        )
        return enrollment.toResponse()
    }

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
        @Valid @RequestBody request: PublicFeriasDesportivasEnrollmentRequest,
    ): FeriasDesportivasEnrollmentResponse {
        val parentId = resolveParentFromPublicRequest(request)

        return performEnrollment(
            editionId = request.editionId,
            parentId = parentId,
            athleteId = request.athleteId,
            childName = request.childName,
            childBirthDate = request.childBirthDate,
            isAdccaAthlete = request.isAdccaAthlete,
            selectedDays = request.selectedDays,
            selectedTiers = request.selectedTiers,
            observations = request.observations,
        ).toResponse()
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

    private fun performEnrollment(
        editionId: String,
        parentId: UUID,
        athleteId: String?,
        childName: String,
        childBirthDate: LocalDate,
        isAdccaAthlete: Boolean,
        selectedDays: List<LocalDate>?,
        selectedTiers: List<TierSelectionDto>?,
        observations: String?,
    ): FeriasDesportivasEnrollment {
        return if (!selectedDays.isNullOrEmpty()) {
            enrollmentService.enrollWithDays(
                editionId = UUID.fromString(editionId),
                parentId = parentId,
                athleteId = athleteId?.let { UUID.fromString(it) },
                childName = childName,
                childBirthDate = childBirthDate,
                isAdccaAthlete = isAdccaAthlete,
                selectedDays = selectedDays,
                observations = observations,
            )
        } else {
            enrollmentService.enroll(
                editionId = UUID.fromString(editionId),
                parentId = parentId,
                athleteId = athleteId?.let { UUID.fromString(it) },
                childName = childName,
                childBirthDate = childBirthDate,
                isAdccaAthlete = isAdccaAthlete,
                selectedTiers = selectedTiers.orEmpty().map {
                    TierSelection(it.tierId, it.quantity)
                },
                observations = observations,
            )
        }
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
            ?: throw BadRequestException("parentName ou parentId é obrigatório")
        val email = parentEmail
            ?: throw BadRequestException("parentEmail ou parentId é obrigatório")
        return parentService.findOrCreate(
            email = email,
            name = name,
            phone = parentPhone,
            nif = null,
            cc = null,
            ccValidity = null,
            relation = ParentRelation.MAE,
            whatsAppConsent = false,
        ).id!!
    }

    private fun resolveParentFromPublicRequest(
        request: PublicFeriasDesportivasEnrollmentRequest,
    ): UUID {
        return if (
            !request.parentName.isNullOrBlank() &&
            !request.parentEmail.isNullOrBlank()
        ) {
            // Anonymous form: an existing parent with this email is reused but never modified.
            parentService.findOrCreateForPublicSubmission(
                email = request.parentEmail,
                name = request.parentName,
                phone = request.parentPhone,
                nif = null,
                cc = null,
                ccValidity = null,
                relation = ParentRelation.MAE,
                whatsAppConsent = false,
            ).id!!
        } else {
            val athleteId = request.athleteId?.let { UUID.fromString(it) }
                ?: throw BadRequestException(
                    "Athlete ID is required when parent data is not provided",
                )
            val athlete = athleteRepository.findById(athleteId)
                .orElseThrow {
                    BadRequestException(Messages.ATHLETE_NOT_FOUND.format(athleteId))
                }
            athlete.parent.id!!
        }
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
            tiers = priceTiers.map {
                PriceTierResponse(
                    id = it.id.toString(),
                    label = it.label,
                    priceAthlete = it.priceAthlete,
                    priceNonAthlete = it.priceNonAthlete,
                    unit = it.unit.name,
                )
            },
            pricePerDayAthlete = pricePerDayAthlete,
            pricePerDayNonAthlete = pricePerDayNonAthlete,
            pricePerWeekAthlete = pricePerWeekAthlete,
            pricePerWeekNonAthlete = pricePerWeekNonAthlete,
            dailyPrograms = dailyPrograms.sortedBy { it.date }.map {
                DailyProgramResponse(
                    id = it.id.toString(),
                    date = it.date.toString(),
                    programName = it.programName,
                )
            },
            createdAt = createdAt?.toString(),
        )
    }

    private fun FeriasDesportivasEnrollment.toResponse(): FeriasDesportivasEnrollmentResponse {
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
            isAdccaAthlete = isAdccaAthlete,
            selectedTiers = selectedTiers.map {
                SelectedTierResponse(
                    tierId = it.tierId,
                    label = it.label,
                    quantity = it.quantity,
                    unitPrice = it.unitPrice,
                )
            },
            selectedDays = selectedDays,
            totalAmount = totalAmount,
            billingMonth = billingMonth,
            status = status.name,
            waitlisted = waitlisted,
            observations = observations,
            createdAt = createdAt?.toString(),
        )
    }
}
