package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.SaveEvaluationsRequest
import pt.adcca.controller.dto.TeamEvaluationsResponse
import pt.adcca.service.PlayerEvaluationService

/** The behaviour evaluation of a team's players: the admin fills it in and coaches never see it. */
@RestController
@RequestMapping("/api/v1/admin/certification/teams/{teamId}/evaluations")
@PreAuthorize("hasRole('ADMIN')")
class PlayerEvaluationController(private val service: PlayerEvaluationService) {

    @GetMapping
    fun get(@PathVariable teamId: UUID): TeamEvaluationsResponse = service.get(teamId)

    @PutMapping("/{round}")
    fun save(
        @PathVariable teamId: UUID,
        @PathVariable round: Int,
        @Valid @RequestBody request: SaveEvaluationsRequest,
    ): TeamEvaluationsResponse = service.save(teamId, round, request)
}
