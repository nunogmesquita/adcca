package pt.adcca.controller

import jakarta.validation.Valid
import java.time.LocalDate
import java.util.UUID
import org.springframework.format.annotation.DateTimeFormat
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
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.GameLogisticsRequest
import pt.adcca.controller.dto.SaveSeasonPlanRequest
import pt.adcca.controller.dto.SaveWeekPlanRequest
import pt.adcca.controller.dto.SeasonPlanResponse
import pt.adcca.controller.dto.TrainingBlockRequest
import pt.adcca.controller.dto.TrainingBlockResponse
import pt.adcca.controller.dto.WeekPlanResponse
import pt.adcca.service.CoachAuthService
import pt.adcca.service.SeasonPlanService
import pt.adcca.service.WeekPlanService

/** A team's season plan and training blocks, for the coaches of that team. */
@RestController
@RequestMapping("/api/v1/admin/coaches/my-teams/{teamId}/plan")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class SeasonPlanController(
    private val coachAuthService: CoachAuthService,
    private val service: SeasonPlanService,
    private val weekService: WeekPlanService,
) {

    private fun me(jwt: Jwt?) = coachAuthService.resolveCoach(jwt).id!!

    @GetMapping
    fun plan(@AuthenticationPrincipal jwt: Jwt?, @PathVariable teamId: UUID): SeasonPlanResponse =
        service.plan(teamId, me(jwt))

    @PutMapping
    fun save(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @Valid @RequestBody request: SaveSeasonPlanRequest,
    ): SeasonPlanResponse = service.save(teamId, me(jwt), request)

    @GetMapping("/weeks/{day}")
    fun week(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) day: LocalDate,
    ): WeekPlanResponse = weekService.week(teamId, me(jwt), day)

    @PutMapping("/weeks/{day}")
    fun saveWeek(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) day: LocalDate,
        @Valid @RequestBody request: SaveWeekPlanRequest,
    ): WeekPlanResponse = weekService.save(teamId, me(jwt), day, request)

    @PutMapping("/games/{eventId}/logistics")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun saveLogistics(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable eventId: UUID,
        @Valid @RequestBody request: GameLogisticsRequest,
    ) = weekService.saveLogistics(teamId, me(jwt), eventId, request)

    @PostMapping("/blocks")
    @ResponseStatus(HttpStatus.CREATED)
    fun createBlock(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @Valid @RequestBody request: TrainingBlockRequest,
    ): TrainingBlockResponse = service.createBlock(teamId, me(jwt), request)

    @PutMapping("/blocks/{blockId}")
    fun updateBlock(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable blockId: UUID,
        @Valid @RequestBody request: TrainingBlockRequest,
    ): TrainingBlockResponse = service.updateBlock(teamId, me(jwt), blockId, request)

    @DeleteMapping("/blocks/{blockId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun deleteBlock(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable blockId: UUID,
    ) = service.deleteBlock(teamId, me(jwt), blockId)
}
