package pt.adcca.controller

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
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.ImportSourceResponse
import pt.adcca.controller.dto.PlanBaseResponse
import pt.adcca.controller.dto.PlanResponse
import pt.adcca.controller.dto.PlannedTrainingResponse
import pt.adcca.controller.dto.SavePlanRequest
import pt.adcca.controller.dto.SaveTemplateRequest
import pt.adcca.controller.dto.TemplateResponse
import pt.adcca.controller.dto.TemplateSummaryResponse
import pt.adcca.service.CoachAuthService
import pt.adcca.service.UtPlanService
import pt.adcca.service.UtPlanSourceService
import pt.adcca.service.UtTemplateService

/** A training session's plan, and the club's training templates. */
@RestController
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class UtPlanController(
    private val coachAuthService: CoachAuthService,
    private val plans: UtPlanService,
    private val templates: UtTemplateService,
    private val sources: UtPlanSourceService,
) {

    private fun me(jwt: Jwt?): UUID = coachAuthService.resolveCoach(jwt).id!!

    @GetMapping("/api/v1/admin/coaches/my-teams/{teamId}/calendar/events/{eventId}/plan")
    fun plan(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
    ): PlanResponse =
        plans.get(teamId, eventId, me(jwt))

    @PutMapping("/api/v1/admin/coaches/my-teams/{teamId}/calendar/events/{eventId}/plan")
    fun savePlan(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @RequestBody request: SavePlanRequest,
    ): PlanResponse = plans.save(teamId, eventId, me(jwt), request)

    @DeleteMapping("/api/v1/admin/coaches/my-teams/{teamId}/calendar/events/{eventId}/plan")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun deletePlan(@AuthenticationPrincipal jwt: Jwt?, @PathVariable teamId: UUID, @PathVariable eventId: UUID) =
        plans.delete(teamId, eventId, me(jwt))

    /** The teams with planned trainings to start one of this team's from, its own first. */
    @GetMapping("/api/v1/admin/coaches/my-teams/{teamId}/plan-sources")
    fun sourceTeams(@AuthenticationPrincipal jwt: Jwt?, @PathVariable teamId: UUID): List<ImportSourceResponse> =
        sources.teams(teamId, me(jwt))

    @GetMapping("/api/v1/admin/coaches/my-teams/{teamId}/plan-sources/{sourceTeamId}")
    fun sourceTrainings(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable sourceTeamId: UUID,
    ): List<PlannedTrainingResponse> = sources.trainings(teamId, me(jwt), sourceTeamId)

    @GetMapping("/api/v1/admin/coaches/my-teams/{teamId}/plan-sources/{sourceTeamId}/{eventId}")
    fun sourcePlan(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable sourceTeamId: UUID,
        @PathVariable eventId: UUID,
    ): PlanBaseResponse = sources.plan(teamId, me(jwt), sourceTeamId, eventId)

    @GetMapping("/api/v1/coach/ut-templates")
    fun templates(@RequestParam(required = false) sport: String?): List<TemplateSummaryResponse> =
        templates.list(sport)

    @GetMapping("/api/v1/coach/ut-templates/{id}")
    fun template(@PathVariable id: UUID): TemplateResponse = templates.get(id)

    @PostMapping("/api/v1/coach/ut-templates")
    @ResponseStatus(HttpStatus.CREATED)
    fun createTemplate(
        @AuthenticationPrincipal jwt: Jwt?,
        @RequestBody request: SaveTemplateRequest,
    ): TemplateResponse =
        templates.create(me(jwt), request)

    @DeleteMapping("/api/v1/coach/ut-templates/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun deleteTemplate(@AuthenticationPrincipal jwt: Jwt?, @PathVariable id: UUID) =
        templates.delete(me(jwt), id)
}
