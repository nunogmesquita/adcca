package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.AthleteAvailabilityResponse
import pt.adcca.controller.dto.InjuredRequest
import pt.adcca.service.AthleteAvailabilityService
import pt.adcca.service.InjuryService
import pt.adcca.service.PhysicalAccessService

/**
 * Whether an athlete is injured, and their attendance. Coaches of their current squad write; whoever
 * may see the athlete's history reads.
 */
@RestController
@RequestMapping("/api/v1/coach/athletes/{athleteId}/availability")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class AthleteAvailabilityController(
    private val access: PhysicalAccessService,
    private val availability: AthleteAvailabilityService,
    private val injuries: InjuryService,
) {

    @GetMapping
    fun get(@AuthenticationPrincipal jwt: Jwt?, @PathVariable athleteId: UUID): AthleteAvailabilityResponse =
        availability.of(athleteId, access.forReading(jwt, athleteId).scope)

    @PutMapping
    fun save(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable athleteId: UUID,
        @Valid @RequestBody request: InjuredRequest,
    ): AthleteAvailabilityResponse {
        val writer = access.forWriting(jwt, athleteId)
        injuries.save(athleteId, writer.coachId!!, request)
        return availability.of(athleteId, writer.scope)
    }
}
