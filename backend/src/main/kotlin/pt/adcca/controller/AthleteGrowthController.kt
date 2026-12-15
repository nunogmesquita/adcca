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
import pt.adcca.controller.dto.BodyMeasuresRequest
import pt.adcca.controller.dto.BodyMeasuresResponse
import pt.adcca.controller.dto.GrowthResponse
import pt.adcca.controller.dto.ParentHeightsRequest
import pt.adcca.error.ForbiddenException
import pt.adcca.error.Messages
import pt.adcca.service.GrowthService
import pt.adcca.service.PhysicalAccessService

/** An athlete's growth, for the admin and the coaches of their current squad. */
@RestController
@RequestMapping("/api/v1/coach/athletes/{athleteId}")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class AthleteGrowthController(
    private val access: PhysicalAccessService,
    private val growth: GrowthService,
) {

    @GetMapping("/growth")
    fun growth(@AuthenticationPrincipal jwt: Jwt?, @PathVariable athleteId: UUID): GrowthResponse {
        if (!access.forReading(jwt, athleteId).scope.allSeasons) {
            throw ForbiddenException(Messages.ATHLETE_HISTORY_FORBIDDEN)
        }
        return growth.growth(athleteId)
    }

    @PutMapping("/body")
    fun saveBody(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable athleteId: UUID,
        @Valid @RequestBody request: BodyMeasuresRequest,
    ): BodyMeasuresResponse {
        access.forPaperwork(jwt, athleteId)
        return growth.saveBody(athleteId, request)
    }

    @PutMapping("/parent-heights")
    fun saveParentHeights(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable athleteId: UUID,
        @Valid @RequestBody request: ParentHeightsRequest,
    ): GrowthResponse = growth.saveParentHeights(athleteId, access.forWriting(jwt, athleteId).coachId, request)
}
