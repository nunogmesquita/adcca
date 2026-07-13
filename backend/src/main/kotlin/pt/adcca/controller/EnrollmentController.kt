package pt.adcca.controller

import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.CreateEnrollmentRequest
import pt.adcca.controller.dto.EnrollmentSubmissionResponse
import pt.adcca.service.EnrollmentService

@RestController
@RequestMapping("/api/v1/enrollments")
class EnrollmentController(
    private val enrollmentService: EnrollmentService,
) {

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun createEnrollment(
        @Valid @RequestBody request: CreateEnrollmentRequest,
    ): EnrollmentSubmissionResponse {
        return enrollmentService.createEnrollment(request)
    }
}
