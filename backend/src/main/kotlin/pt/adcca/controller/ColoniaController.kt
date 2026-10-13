package pt.adcca.controller

import jakarta.validation.Valid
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
import pt.adcca.controller.dto.ColoniaEditionResponse
import pt.adcca.controller.dto.ColoniaEnrollmentResponse
import pt.adcca.controller.dto.CreateColoniaEditionRequest
import pt.adcca.controller.dto.CreateColoniaEnrollmentRequest
import pt.adcca.controller.dto.PublicColoniaEnrollmentRequest
import pt.adcca.controller.dto.PublicEditionEnrollmentResponse
import pt.adcca.controller.dto.UpdateColoniaEditionRequest
import pt.adcca.controller.dto.UpdateColoniaEnrollmentRequest
import pt.adcca.model.ColoniaEdition
import pt.adcca.model.ColoniaEnrollment
import pt.adcca.service.ColoniaEditionService
import pt.adcca.service.ColoniaEnrollmentService
import pt.adcca.service.ParentVerificationTokenService
import pt.adcca.service.PublicSubmitterResolver

@RestController
@RequestMapping("/api/v1")
@Transactional(readOnly = true)
class ColoniaController(
    private val publicSubmitterResolver: PublicSubmitterResolver,
    private val editionService: ColoniaEditionService,
    private val enrollmentService: ColoniaEnrollmentService,
) {

    // --- Admin: Editions ---

    @GetMapping("/admin/colonias/editions")
    fun listEditions(@RequestParam(required = false) season: String?): List<ColoniaEditionResponse> {
        val editions = if (season != null) {
            editionService.listBySeason(season)
        } else {
            editionService.listAll()
        }
        return editions.map { it.toResponse() }
    }

    @GetMapping("/admin/colonias/editions/{id}")
    fun getEdition(@PathVariable id: UUID): ColoniaEditionResponse = editionService.findById(id).toResponse()

    @PostMapping("/admin/colonias/editions")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    fun createEdition(@Valid @RequestBody request: CreateColoniaEditionRequest): ColoniaEditionResponse {
        val edition = editionService.createEdition(
            ColoniaEdition(
                name = request.name.trim(),
                startDate = request.startDate,
                endDate = request.endDate,
                season = request.season,
                price = request.price,
                maxCapacity = request.maxCapacity,
                waitlistEnabled = request.waitlistEnabled ?: false,
                observations = request.observations?.trim()?.ifBlank { null },
                isOpen = true,
            ),
        )
        return edition.toResponse()
    }

    @PutMapping("/admin/colonias/editions/{id}")
    @Transactional
    fun updateEdition(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateColoniaEditionRequest,
    ): ColoniaEditionResponse {
        val edition = editionService.updateEdition(
            editionId = id,
            name = request.name,
            startDate = request.startDate,
            endDate = request.endDate,
            season = request.season,
            price = request.price,
            maxCapacity = request.maxCapacity,
            observations = request.observations,
            waitlistEnabled = request.waitlistEnabled ?: false,
        )
        return edition.toResponse()
    }

    @PutMapping("/admin/colonias/editions/{id}/open")
    @Transactional
    fun openEdition(@PathVariable id: UUID): ColoniaEditionResponse = editionService.openEdition(id).toResponse()

    @PutMapping("/admin/colonias/editions/{id}/close")
    @Transactional
    fun closeEdition(@PathVariable id: UUID): ColoniaEditionResponse = editionService.closeEdition(id).toResponse()

    @DeleteMapping("/admin/colonias/editions/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    fun deleteEdition(@PathVariable id: UUID) = editionService.deleteEdition(id)

    // --- Admin: Enrollments ---

    @GetMapping("/admin/colonias/editions/{id}/enrollments")
    fun listEnrollments(@PathVariable id: UUID): List<ColoniaEnrollmentResponse> =
        enrollmentService.listByEdition(id).map { it.toResponse() }

    @GetMapping("/admin/colonias/enrollments/{id}")
    fun getEnrollment(@PathVariable id: UUID): ColoniaEnrollmentResponse =
        enrollmentService.findById(id).toResponse()

    @PostMapping("/admin/colonias/enrollments")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    fun createAdminEnrollment(@Valid @RequestBody request: CreateColoniaEnrollmentRequest): ColoniaEnrollmentResponse =
        enrollFromRequest(request)

    @PutMapping("/admin/colonias/enrollments/{id}")
    @Transactional
    fun updateEnrollment(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateColoniaEnrollmentRequest,
    ): ColoniaEnrollmentResponse {
        val enrollment = enrollmentService.updateEnrollment(
            enrollmentId = id,
            childName = request.childName,
            childBirthDate = request.childBirthDate,
            schoolYear = request.schoolYear,
            observations = request.observations,
        )
        return enrollment.toResponse()
    }

    @PutMapping("/admin/colonias/enrollments/{id}/cancel")
    @Transactional
    fun cancelEnrollment(@PathVariable id: UUID): ColoniaEnrollmentResponse =
        enrollmentService.cancelEnrollment(id).toResponse()

    @DeleteMapping("/admin/colonias/enrollments/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    fun deleteEnrollment(@PathVariable id: UUID) =
        enrollmentService.deleteEnrollment(id)

    // --- Public ---

    @GetMapping("/colonias/editions")
    fun listOpenEditions(): List<ColoniaEditionResponse> = editionService.listOpen().map { it.toResponse() }

    @PostMapping("/colonias/enrollments")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    fun createEnrollment(
        @RequestHeader(ParentVerificationTokenService.HEADER, required = false) token: String?,
        @Valid @RequestBody request: PublicColoniaEnrollmentRequest,
    ): PublicEditionEnrollmentResponse {
        val submitter = publicSubmitterResolver.resolve(
            verificationToken = token,
            athleteId = request.athleteId,
            parentName = request.parentName,
            parentEmail = request.parentEmail,
            parentPhone = request.parentPhone,
        )
        return enrollmentService.enroll(
            editionId = UUID.fromString(request.editionId),
            parentId = submitter.parentId,
            athleteId = submitter.athleteId,
            childName = request.childName,
            childBirthDate = request.childBirthDate,
            schoolYear = request.schoolYear,
            observations = request.observations,
        ).toPublicResponse()
    }

    // --- Helpers ---

    private fun enrollFromRequest(request: CreateColoniaEnrollmentRequest): ColoniaEnrollmentResponse {
        val enrollment = enrollmentService.enroll(
            editionId = UUID.fromString(request.editionId),
            parentId = UUID.fromString(request.parentId),
            athleteId = request.athleteId?.let { UUID.fromString(it) },
            childName = request.childName,
            childBirthDate = request.childBirthDate,
            schoolYear = request.schoolYear,
            observations = request.observations,
        )
        return enrollment.toResponse()
    }

    // --- Mappers ---

    private fun ColoniaEdition.toResponse(): ColoniaEditionResponse {
        val count = enrollmentService.countByEdition(id!!)
        return ColoniaEditionResponse(
            id = id.toString(),
            name = name,
            startDate = startDate.toString(),
            endDate = endDate.toString(),
            season = season,
            price = price,
            maxCapacity = maxCapacity,
            waitlistEnabled = waitlistEnabled,
            observations = observations,
            isOpen = isOpen,
            enrollmentCount = count,
            createdAt = createdAt?.toString(),
        )
    }

    private fun ColoniaEnrollment.toPublicResponse() = PublicEditionEnrollmentResponse(
        id = id.toString(),
        editionName = edition.name,
        childName = childName,
        amount = amount,
        billingMonth = billingMonth,
        status = status.name,
        waitlisted = waitlisted,
    )

    private fun ColoniaEnrollment.toResponse(): ColoniaEnrollmentResponse {
        return ColoniaEnrollmentResponse(
            id = id.toString(),
            editionId = edition.id.toString(),
            editionName = edition.name,
            parentId = parent.id.toString(),
            parentName = parent.name,
            parentEmail = parent.email,
            athleteId = athlete?.id?.toString(),
            childName = childName,
            childBirthDate = childBirthDate.toString(),
            schoolYear = schoolYear,
            amount = amount,
            billingMonth = billingMonth,
            status = status.name,
            waitlisted = waitlisted,
            observations = observations,
            createdAt = createdAt?.toString(),
        )
    }
}
