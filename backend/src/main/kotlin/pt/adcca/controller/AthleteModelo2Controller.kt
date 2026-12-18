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
import pt.adcca.controller.dto.Modelo2Request
import pt.adcca.controller.dto.Modelo2Response
import pt.adcca.service.Modelo2Service
import pt.adcca.service.PhysicalAccessService

/** The Modelo 2 is club paperwork, like the EMD: the coach and the admin record it. */
@RestController
@RequestMapping("/api/v1/coach/athletes/{athleteId}/modelo2")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class AthleteModelo2Controller(
    private val access: PhysicalAccessService,
    private val modelo2: Modelo2Service,
) {

    @GetMapping
    fun get(@AuthenticationPrincipal jwt: Jwt?, @PathVariable athleteId: UUID): Modelo2Response {
        access.forReadingPaperwork(jwt, athleteId)
        return modelo2.get(athleteId)
    }

    @PutMapping
    fun save(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable athleteId: UUID,
        @Valid @RequestBody request: Modelo2Request,
    ): Modelo2Response = modelo2.save(athleteId, access.forPaperwork(jwt, athleteId), request)
}
