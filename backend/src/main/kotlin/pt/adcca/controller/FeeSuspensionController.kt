package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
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
import pt.adcca.config.BusinessTime
import pt.adcca.controller.dto.CreateFeeSuspensionRequest
import pt.adcca.controller.dto.EndFeeSuspensionRequest
import pt.adcca.controller.dto.FeeSuspensionResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.FeeSuspension
import pt.adcca.service.FeeSuspensionService

@RestController
@RequestMapping("/api/v1/admin/suspensions")
@Transactional(readOnly = true)
@PreAuthorize("hasRole('ADMIN')")
class FeeSuspensionController(
    private val feeSuspensionService: FeeSuspensionService,
) {

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    fun createSuspension(@Valid @RequestBody request: CreateFeeSuspensionRequest): FeeSuspensionResponse {
        val suspension = when {
            request.parentId != null -> feeSuspensionService.createForParent(
                parentId = UUID.fromString(request.parentId),
                startDate = request.startDate,
                endDate = request.endDate,
                reason = request.reason,
            )

            request.athleteId != null -> feeSuspensionService.createForAthlete(
                athleteId = UUID.fromString(request.athleteId),
                startDate = request.startDate,
                endDate = request.endDate,
                reason = request.reason,
            )

            request.enrollmentId != null -> feeSuspensionService.createForEnrollment(
                enrollmentId = UUID.fromString(request.enrollmentId),
                startDate = request.startDate,
                endDate = request.endDate,
                reason = request.reason,
            )

            else -> throw BadRequestException(Messages.MISSING_ID_ERROR)
        }
        return suspension.toResponse()
    }

    @GetMapping
    fun listSuspensions(
        @RequestParam(required = false) parentId: UUID?,
        @RequestParam(required = false) athleteId: UUID?,
        @RequestParam(required = false) enrollmentId: UUID?,
    ): List<FeeSuspensionResponse> {
        val suspensions = when {
            parentId != null -> feeSuspensionService.listByParent(parentId)
            athleteId != null -> feeSuspensionService.listByAthlete(athleteId)
            enrollmentId != null -> feeSuspensionService.listByEnrollment(enrollmentId)
            else -> throw BadRequestException(Messages.MISSING_ID_ERROR)
        }
        return suspensions.map { it.toResponse() }
    }

    @PutMapping("/{id}/end")
    @Transactional
    fun endSuspension(
        @PathVariable id: UUID,
        @RequestBody(required = false) request: EndFeeSuspensionRequest?,
    ): FeeSuspensionResponse {
        val endDate = request?.endDate ?: BusinessTime.today()
        val updated = feeSuspensionService.endSuspension(id, endDate)
        return updated.toResponse()
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional // the class default is read-only, which silently dropped the delete
    fun deleteSuspension(@PathVariable id: UUID) {
        feeSuspensionService.deleteSuspension(id)
    }
}

private fun FeeSuspension.toResponse(): FeeSuspensionResponse {
    return FeeSuspensionResponse(
        id = id.toString(),
        parentId = parent?.id?.toString(),
        parentName = parent?.name,
        athleteId = athlete?.id?.toString(),
        athleteName = athlete?.name,
        enrollmentId = enrollment?.id?.toString(),
        enrollmentLabel = enrollment?.let { "${it.activity.sport} - ${it.activity.level}" },
        startDate = startDate.toString(),
        endDate = endDate?.toString(),
        reason = reason,
        isActive = isActiveOn(BusinessTime.today()),
        createdAt = createdAt?.toString(),
    )
}
