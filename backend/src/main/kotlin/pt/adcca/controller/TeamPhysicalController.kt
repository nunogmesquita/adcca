package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.AssessmentResponse
import pt.adcca.controller.dto.AssessmentSummaryResponse
import pt.adcca.controller.dto.FitnessComparisonResponse
import pt.adcca.controller.dto.MetricRequest
import pt.adcca.controller.dto.MetricResponse
import pt.adcca.controller.dto.PhysicalAthleteResponse
import pt.adcca.controller.dto.SaveAssessmentRequest
import pt.adcca.service.AssessmentService
import pt.adcca.service.CoachAuthService
import pt.adcca.service.FitnessComparisonService
import pt.adcca.service.MetricService
import pt.adcca.service.TeamPhysicalService

/** A team's physical tab: its squad's status, its testing sessions, and the club's list of tests. */
@RestController
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class TeamPhysicalController(
    private val coachAuthService: CoachAuthService,
    private val physical: TeamPhysicalService,
    private val assessments: AssessmentService,
    private val metrics: MetricService,
    private val comparison: FitnessComparisonService,
) {

    private fun me(jwt: Jwt?): UUID = coachAuthService.resolveCoach(jwt).id!!

    @GetMapping("$TEAM/physical")
    fun overview(@AuthenticationPrincipal jwt: Jwt?, @PathVariable teamId: UUID): List<PhysicalAthleteResponse> =
        physical.overview(teamId, me(jwt))

    @GetMapping("$TEAM/assessments")
    fun list(@AuthenticationPrincipal jwt: Jwt?, @PathVariable teamId: UUID): List<AssessmentSummaryResponse> =
        assessments.list(teamId, me(jwt))

    @GetMapping("$TEAM/assessments/{assessmentId}")
    fun get(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable assessmentId: UUID,
    ): AssessmentResponse = assessments.get(teamId, assessmentId, me(jwt))

    @PostMapping("$TEAM/assessments")
    @ResponseStatus(HttpStatus.CREATED)
    fun create(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @Valid @RequestBody request: SaveAssessmentRequest,
    ): AssessmentResponse = assessments.create(teamId, me(jwt), request)

    @PutMapping("$TEAM/assessments/{assessmentId}")
    fun update(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable assessmentId: UUID,
        @Valid @RequestBody request: SaveAssessmentRequest,
    ): AssessmentResponse = assessments.update(teamId, assessmentId, me(jwt), request)

    @DeleteMapping("$TEAM/assessments/{assessmentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun delete(@AuthenticationPrincipal jwt: Jwt?, @PathVariable teamId: UUID, @PathVariable assessmentId: UUID) =
        assessments.delete(teamId, assessmentId, me(jwt))

    @GetMapping("$TEAM/fitness/compare")
    fun compare(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @RequestParam from: UUID,
        @RequestParam to: UUID,
    ): FitnessComparisonResponse = comparison.compare(teamId, me(jwt), from, to)

    @GetMapping("/api/v1/coach/metrics")
    fun metrics(@AuthenticationPrincipal jwt: Jwt?): List<MetricResponse> = metrics.list(me(jwt))

    @PostMapping("/api/v1/coach/metrics")
    @ResponseStatus(HttpStatus.CREATED)
    fun createMetric(@AuthenticationPrincipal jwt: Jwt?, @Valid @RequestBody request: MetricRequest): MetricResponse =
        metrics.create(me(jwt), request)

    @PutMapping("/api/v1/coach/metrics/{id}")
    fun updateMetric(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable id: UUID,
        @Valid @RequestBody request: MetricRequest,
    ): MetricResponse = metrics.update(me(jwt), id, request)

    private companion object {
        const val TEAM = "/api/v1/admin/coaches/my-teams/{teamId}"
    }
}
