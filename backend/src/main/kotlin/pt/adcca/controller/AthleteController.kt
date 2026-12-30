package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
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
import pt.adcca.controller.dto.AthleteDetailResponse
import pt.adcca.controller.dto.AthleteListResponse
import pt.adcca.controller.dto.AthletePaymentOverviewResponse
import pt.adcca.controller.dto.AthleteSearchResult
import pt.adcca.controller.dto.AthleteTeamResponse
import pt.adcca.controller.dto.BulkDeleteRequest
import pt.adcca.controller.dto.BulkDeleteResponse
import pt.adcca.controller.dto.CreateAdminEnrollmentRequest
import pt.adcca.controller.dto.DeleteEnrollmentResponse
import pt.adcca.controller.dto.EnrollmentSubmissionAdminResponse
import pt.adcca.controller.dto.SetFeeOverrideRequest
import pt.adcca.controller.dto.UpdateAdminEnrollmentRequest
import pt.adcca.controller.dto.UpdateAthleteNotesRequest
import pt.adcca.controller.dto.UpdateAthleteRequest
import pt.adcca.error.Messages
import pt.adcca.service.AdminEnrollmentService
import pt.adcca.service.AthleteService
import pt.adcca.service.AthleteTeamService
import pt.adcca.service.BulkDeleter
import pt.adcca.service.CoachScopeService
import pt.adcca.service.FeeCalculationService
import pt.adcca.service.SeasonService

@Suppress("TooManyFunctions")
@RestController
@RequestMapping("/api/v1/admin")
class AthleteController(
    private val imageConsentService: pt.adcca.service.ImageConsentService,
    private val coachScopeService: CoachScopeService,
    private val athleteService: AthleteService,
    private val feeCalculationService: FeeCalculationService,
    private val adminEnrollmentService: AdminEnrollmentService,
    private val seasonService: SeasonService,
    private val athleteTeamService: AthleteTeamService,
    private val bulkDeleter: BulkDeleter,
) {

    // --- Athletes ---

    @GetMapping("/athletes")
    fun listAthletes(
        @RequestParam(required = false, defaultValue = "false") includeArchived: Boolean,
        @RequestParam(required = false) season: String?,
    ): List<AthleteListResponse> {
        val activeSeason = seasonService.getActiveSeason().name
        val targetSeason = season ?: activeSeason
        val athletes = athleteService.getAthletes(
            includeArchived,
            targetSeason,
            historical = targetSeason != activeSeason,
        )
        val scope = coachScopeService.currentScope() ?: return athletes
        return athletes.filter { UUID.fromString(it.id) in scope.athleteIds }.map { it.forCoach() }
    }

    /** This season's athletes whose guardian did not authorise images, shown where news photos are added. */
    @GetMapping("/athletes/no-image-consent")
    @PreAuthorize("hasRole('ADMIN')")
    fun withoutImageConsent(): List<pt.adcca.service.NoImageConsentAthlete> =
        imageConsentService.withoutInActiveSeason()

    @GetMapping("/athletes/search")
    @PreAuthorize("hasRole('ADMIN')")
    fun searchAthletes(@RequestParam name: String): List<AthleteSearchResult> =
        athleteService.searchByName(name)

    @PostMapping("/athletes")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    fun createAthlete(@Valid @RequestBody request: UpdateAthleteRequest): AthleteDetailResponse {
        return athleteService.createAthlete(request)
    }

    @GetMapping("/athletes/{id}")
    fun getAthlete(@PathVariable id: UUID): AthleteDetailResponse {
        val scope = coachScopeService.currentScope() ?: return athleteService.getAthleteById(id)
        scope.requireAthlete(id)
        return athleteService.getAthleteById(id).forCoach(scope)
    }

    /** The athlete's teams in a season (default: the active one); a coach only sees their own teams. */
    @GetMapping("/athletes/{id}/teams")
    fun getAthleteTeams(
        @PathVariable id: UUID,
        @RequestParam(required = false) season: String?,
    ): List<AthleteTeamResponse> {
        val scope = coachScopeService.currentScope()
        scope?.requireAthlete(id)
        return athleteTeamService.teamsOf(id, season, scope?.teamIds)
    }

    @PutMapping("/athletes/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    fun updateAthlete(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateAthleteRequest,
    ): AthleteDetailResponse {
        return athleteService.updateAthlete(
            id = id,
            request = request,
        )
    }

    /** What the club writes for itself about an athlete, which only admins see. */
    @PutMapping("/athletes/{id}/notes")
    @PreAuthorize("hasRole('ADMIN')")
    fun updateAthleteNotes(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateAthleteNotesRequest,
    ): AthleteDetailResponse = athleteService.updateNotes(id, request.notes)

    @PutMapping("/athletes/{id}/siblings/{siblingId}")
    @PreAuthorize("hasRole('ADMIN')")
    fun linkSibling(
        @PathVariable id: UUID,
        @PathVariable siblingId: UUID,
    ): AthleteDetailResponse = athleteService.linkSibling(id, siblingId)

    @DeleteMapping("/athletes/{id}/siblings/{siblingId}")
    @PreAuthorize("hasRole('ADMIN')")
    fun unlinkSibling(
        @PathVariable id: UUID,
        @PathVariable siblingId: UUID,
    ): AthleteDetailResponse = athleteService.unlinkSibling(id, siblingId)

    // --- Athlete Payments ---

    @GetMapping("/athletes/{id}/payments")
    fun getAthletePayments(@PathVariable id: UUID): AthletePaymentOverviewResponse {
        return feeCalculationService.getAthletePayments(id)
    }

    // --- Fee Overrides ---

    @PutMapping("/athletes/{id}/fee-override")
    @PreAuthorize("hasRole('ADMIN')")
    fun setAthleteFeeOverride(
        @PathVariable id: UUID,
        @Valid @RequestBody request: SetFeeOverrideRequest,
    ): AthletePaymentOverviewResponse {
        feeCalculationService.setAthleteFeeOverride(
            athleteId = id,
            amount = request.amount,
            note = request.note,
        )
        return feeCalculationService.getAthletePayments(id)
    }

    @DeleteMapping("/athletes/{id}/fee-override")
    @PreAuthorize("hasRole('ADMIN')")
    fun clearAthleteFeeOverride(@PathVariable id: UUID): AthletePaymentOverviewResponse {
        feeCalculationService.clearAthleteFeeOverride(athleteId = id)
        return feeCalculationService.getAthletePayments(id)
    }

    @PutMapping("/enrollments/{id}/fee-override")
    @PreAuthorize("hasRole('ADMIN')")
    fun setEnrollmentFeeOverride(
        @PathVariable id: UUID,
        @Valid @RequestBody request: SetFeeOverrideRequest,
    ): AthletePaymentOverviewResponse {
        val athleteId = feeCalculationService.setEnrollmentFeeOverride(
            enrollmentId = id,
            amount = request.amount,
            note = request.note,
        )
        return feeCalculationService.getAthletePayments(athleteId)
    }

    @DeleteMapping("/enrollments/{id}/fee-override")
    @PreAuthorize("hasRole('ADMIN')")
    fun clearEnrollmentFeeOverride(@PathVariable id: UUID): AthletePaymentOverviewResponse {
        val athleteId = feeCalculationService.clearEnrollmentFeeOverride(enrollmentId = id)
        return feeCalculationService.getAthletePayments(athleteId)
    }

    // --- Enrollments ---

    @GetMapping("/enrollments")
    fun listEnrollments(
        @RequestParam(required = false) season: String?,
    ): List<EnrollmentSubmissionAdminResponse> {
        val targetSeason = season ?: seasonService.getActiveSeason().name
        return adminEnrollmentService.getEnrollmentsBySeason(targetSeason)
    }

    @GetMapping("/enrollments/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    fun getEnrollment(@PathVariable id: UUID): EnrollmentSubmissionAdminResponse =
        adminEnrollmentService.getEnrollment(id)

    @PostMapping("/enrollments")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    fun createEnrollment(
        @RequestParam(required = false) season: String?,
        @Valid @RequestBody request: CreateAdminEnrollmentRequest,
    ): EnrollmentSubmissionAdminResponse {
        val targetSeason = season ?: seasonService.getActiveSeason().name
        return adminEnrollmentService.createAdminEnrollment(
            season = targetSeason,
            request = request,
        )
    }

    @PutMapping("/enrollments/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    fun updateEnrollment(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateAdminEnrollmentRequest,
    ): EnrollmentSubmissionAdminResponse {
        return adminEnrollmentService.updateAdminEnrollment(
            submissionId = id,
            request = request,
        )
    }

    /** Deletes several submissions; each parent gets one email for the invoices this cancelled. */
    @PostMapping("/enrollments/bulk-delete")
    @PreAuthorize("hasRole('ADMIN')")
    fun bulkDeleteEnrollments(@Valid @RequestBody request: BulkDeleteRequest): BulkDeleteResponse =
        bulkDeleter.deleteAll(request.ids, adminEnrollmentService::deleteAdminEnrollment)

    @DeleteMapping("/enrollments/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    fun deleteEnrollment(@PathVariable id: UUID): DeleteEnrollmentResponse {
        adminEnrollmentService.deleteAdminEnrollment(id)
        return DeleteEnrollmentResponse(
            deleted = true,
            message = Messages.DELETED_ENROLLMENT,
        )
    }
}
