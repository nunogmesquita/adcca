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
import pt.adcca.controller.dto.ColoniasEditionResponse
import pt.adcca.controller.dto.ColoniasEnrollmentResponse
import pt.adcca.controller.dto.CreateColoniasEditionRequest
import pt.adcca.controller.dto.CreateColoniasEnrollmentRequest
import pt.adcca.controller.dto.PublicColoniasEnrollmentRequest
import pt.adcca.controller.dto.PublicEditionEnrollmentResponse
import pt.adcca.controller.dto.UpdateColoniasEditionRequest
import pt.adcca.controller.dto.UpdateColoniasEnrollmentRequest
import pt.adcca.model.ColoniasEdition
import pt.adcca.model.ColoniasEnrollment
import pt.adcca.service.ColoniasEditionService
import pt.adcca.service.ColoniasEnrollmentService
import pt.adcca.service.ParentVerificationTokenService
import pt.adcca.service.PublicSubmitterResolver
import pt.adcca.service.trimToNull

@RestController
@RequestMapping("/api/v1")
@Transactional(readOnly = true)
@Suppress("TooManyFunctions")
class ColoniasController(
    private val publicSubmitterResolver: PublicSubmitterResolver,
    private val coloniasBillingGaps: pt.adcca.service.ColoniasBillingGaps,
    private val editionService: ColoniasEditionService,
    private val enrollmentService: ColoniasEnrollmentService,
) {

    // --- Admin: Editions ---

    @GetMapping("/admin/colonias/editions")
    fun listEditions(@RequestParam(required = false) season: String?): List<ColoniasEditionResponse> {
        val editions = if (season != null) {
            editionService.listBySeason(season)
        } else {
            editionService.listAll()
        }
        return editions.map { it.toResponse() }
    }

    @GetMapping("/admin/colonias/editions/{id}")
    fun getEdition(@PathVariable id: UUID): ColoniasEditionResponse = editionService.findById(id).toResponse()

    @PostMapping("/admin/colonias/editions")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    fun createEdition(@Valid @RequestBody request: CreateColoniasEditionRequest): ColoniasEditionResponse {
        val edition = editionService.createEdition(
            ColoniasEdition(
                name = request.name.trim(),
                startDate = request.startDate,
                endDate = request.endDate,
                season = request.season,
                price = request.price,
                maxCapacity = request.maxCapacity,
                waitlistEnabled = request.waitlistEnabled ?: false,
                observations = request.observations.trimToNull(),
                isOpen = true,
            ),
        )
        return edition.toResponse()
    }

    @PutMapping("/admin/colonias/editions/{id}")
    @Transactional
    fun updateEdition(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateColoniasEditionRequest,
    ): ColoniasEditionResponse {
        val edition = editionService.updateEdition(
            editionId = id,
            name = request.name,
            startDate = request.startDate,
            endDate = request.endDate,
            season = request.season,
            price = request.price,
            maxCapacity = request.maxCapacity,
            observations = request.observations,
            waitlistEnabled = request.waitlistEnabled,
        )
        return edition.toResponse()
    }

    @PutMapping("/admin/colonias/editions/{id}/open")
    @Transactional
    fun openEdition(@PathVariable id: UUID): ColoniasEditionResponse = editionService.openEdition(id).toResponse()

    @PutMapping("/admin/colonias/editions/{id}/close")
    @Transactional
    fun closeEdition(@PathVariable id: UUID): ColoniasEditionResponse = editionService.closeEdition(id).toResponse()

    @DeleteMapping("/admin/colonias/editions/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    fun deleteEdition(@PathVariable id: UUID) = editionService.deleteEdition(id)

    // --- Admin: Enrollments ---

    @GetMapping("/admin/colonias/editions/{id}/enrollments")
    fun listEnrollments(@PathVariable id: UUID): List<ColoniasEnrollmentResponse> =
        enrollmentService.listByEdition(id).map { it.toResponse() }

    @GetMapping("/admin/colonias/enrollments/{id}")
    fun getEnrollment(@PathVariable id: UUID): ColoniasEnrollmentResponse =
        enrollmentService.findById(id).toResponse()

    @PostMapping("/admin/colonias/enrollments")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    fun createAdminEnrollment(
        @Valid @RequestBody request: CreateColoniasEnrollmentRequest,
    ): ColoniasEnrollmentResponse =
        enrollFromRequest(request)

    @PutMapping("/admin/colonias/enrollments/{id}")
    @Transactional
    fun updateEnrollment(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateColoniasEnrollmentRequest,
    ): ColoniasEnrollmentResponse {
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
    fun cancelEnrollment(@PathVariable id: UUID): ColoniasEnrollmentResponse =
        enrollmentService.cancelEnrollment(id).toResponse()

    @DeleteMapping("/admin/colonias/enrollments/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    fun deleteEnrollment(@PathVariable id: UUID) =
        enrollmentService.deleteEnrollment(id)

    // --- Public ---

    @GetMapping("/colonias/editions")
    fun listOpenEditions(): List<ColoniasEditionResponse> = editionService.listOpen().map { it.toResponse() }

    @PostMapping("/colonias/enrollments")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    fun createEnrollment(
        @RequestHeader(ParentVerificationTokenService.HEADER, required = false) token: String?,
        @Valid @RequestBody request: PublicColoniasEnrollmentRequest,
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
            fromPublicForm = true,
        ).toPublicResponse()
    }

    /** Bills again a place whose billing failed (the bell lists them), and sends the invoice. */
    @PostMapping("/admin/colonias/enrollments/{id}/bill")
    fun billAgain(@PathVariable id: UUID): ColoniasEnrollmentResponse {
        coloniasBillingGaps.billAgain(id)
        return enrollmentService.findById(id).toResponse()
    }

    // --- Helpers ---

    private fun enrollFromRequest(request: CreateColoniasEnrollmentRequest): ColoniasEnrollmentResponse {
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

    private fun ColoniasEdition.toResponse(): ColoniasEditionResponse {
        val count = enrollmentService.countByEdition(id!!)
        return ColoniasEditionResponse(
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

    private fun ColoniasEnrollment.toPublicResponse() = PublicEditionEnrollmentResponse(
        id = id.toString(),
        editionName = edition.name,
        childName = childName,
        amount = amount,
        billingMonth = billingMonth,
        status = status.name,
        waitlisted = waitlisted,
    )

    private fun ColoniasEnrollment.toResponse(): ColoniasEnrollmentResponse {
        return ColoniasEnrollmentResponse(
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
            billingToSettle = if (coloniasBillingGaps.isGap(this)) amount else java.math.BigDecimal.ZERO,
        )
    }
}
