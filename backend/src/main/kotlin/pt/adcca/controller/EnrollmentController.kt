package pt.adcca.controller

import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.ActiveSportResponse
import pt.adcca.controller.dto.AddActivityRequest
import pt.adcca.controller.dto.AthleteMatchRequest
import pt.adcca.controller.dto.AthleteMatchResponse
import pt.adcca.controller.dto.AthleteRenewalResponse
import pt.adcca.controller.dto.AthleteSearchResult
import pt.adcca.controller.dto.CreateEnrollmentRequest
import pt.adcca.controller.dto.EnrollmentSubmissionResponse
import pt.adcca.controller.dto.RenewEnrollmentRequest
import pt.adcca.service.EnrollmentService
import pt.adcca.service.identity.EnrollmentMatchService
import java.util.UUID

@RestController
@RequestMapping("/api/v1/enrollments")
class EnrollmentController(
    private val enrollmentService: EnrollmentService,
    private val enrollmentMatchService: EnrollmentMatchService,
) {

    @PostMapping("/athletes/match")
    fun matchAthlete(
        @Valid @RequestBody request: AthleteMatchRequest,
    ): AthleteMatchResponse {
        return enrollmentMatchService.check(request)
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun createEnrollment(
        @Valid @RequestBody request: CreateEnrollmentRequest,
    ): EnrollmentSubmissionResponse {
        return enrollmentService.createEnrollment(request)
    }

    @PostMapping("/renew")
    @ResponseStatus(HttpStatus.CREATED)
    fun renewEnrollment(
        @Valid @RequestBody request: RenewEnrollmentRequest,
    ): EnrollmentSubmissionResponse {
        return enrollmentService.renewEnrollment(request)
    }

    @PostMapping("/add-activity")
    @ResponseStatus(HttpStatus.CREATED)
    fun addActivity(
        @Valid @RequestBody request: AddActivityRequest,
    ): EnrollmentSubmissionResponse {
        return enrollmentService.addActivities(request)
    }

    @GetMapping("/athletes/search")
    fun searchAthletes(
        @RequestParam name: String,
        @RequestParam(required = false) filter: String?,
    ): List<AthleteSearchResult> {
        return enrollmentService.searchAthletes(name, filter)
    }

    @GetMapping("/athletes/{id}/renewal")
    fun getAthleteRenewalData(
        @PathVariable id: UUID,
    ): AthleteRenewalResponse {
        return enrollmentService.getAthleteRenewalData(id)
    }

    @GetMapping("/athletes/{id}/active-sports")
    fun getAthleteActiveSports(
        @PathVariable id: UUID,
    ): List<ActiveSportResponse> {
        return enrollmentService.getAthleteActiveSports(id)
    }
}
