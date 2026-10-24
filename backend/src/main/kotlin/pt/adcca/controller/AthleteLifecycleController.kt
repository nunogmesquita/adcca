package pt.adcca.controller

import java.util.UUID
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.AthleteEventResponse
import pt.adcca.controller.dto.toResponse
import pt.adcca.service.AthleteEventService

/** An athlete's lifecycle: history, archive, restore. */
@RestController
@RequestMapping("/api/v1/admin/athletes")
@PreAuthorize("hasRole('ADMIN')")
class AthleteLifecycleController(
    private val athleteEventService: AthleteEventService,
) {

    @GetMapping("/{id}/history")
    fun history(@PathVariable id: UUID): List<AthleteEventResponse> =
        athleteEventService.historyOf(id).map { it.toResponse() }
}
