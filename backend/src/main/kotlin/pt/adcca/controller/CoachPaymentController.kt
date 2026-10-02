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
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.CoachPaymentResponse
import pt.adcca.controller.dto.CreateCoachPaymentRequest
import pt.adcca.controller.dto.UpdateCoachPaymentRequest
import pt.adcca.controller.dto.toCoachPaymentResponse
import pt.adcca.service.CoachPaymentService

@RestController
@RequestMapping("/api/v1/admin/coaches/{coachId}/payments")
@Transactional(readOnly = true)
@PreAuthorize("hasRole('ADMIN')")
class CoachPaymentController(
    private val coachPaymentService: CoachPaymentService,
) {

    @GetMapping
    fun list(@PathVariable coachId: UUID): List<CoachPaymentResponse> =
        coachPaymentService.listForCoach(coachId).map { it.toCoachPaymentResponse() }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    fun create(
        @PathVariable coachId: UUID,
        @Valid @RequestBody request: CreateCoachPaymentRequest,
    ): CoachPaymentResponse =
        coachPaymentService.create(
            coachId = coachId,
            description = request.description,
            amount = request.amount,
            date = request.date,
            isRecurring = request.isRecurring,
            recurrenceEnd = request.recurrenceEnd,
        ).toCoachPaymentResponse()

    @PutMapping("/{paymentId}")
    @Transactional
    fun update(
        @PathVariable coachId: UUID,
        @PathVariable paymentId: UUID,
        @Valid @RequestBody request: UpdateCoachPaymentRequest,
    ): CoachPaymentResponse =
        coachPaymentService.update(
            coachId = coachId,
            paymentId = paymentId,
            description = request.description,
            amount = request.amount,
            date = request.date,
            recurrenceEnd = request.recurrenceEnd,
        ).toCoachPaymentResponse()

    @DeleteMapping("/{paymentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    fun delete(
        @PathVariable coachId: UUID,
        @PathVariable paymentId: UUID,
    ) = coachPaymentService.delete(coachId, paymentId)
}
