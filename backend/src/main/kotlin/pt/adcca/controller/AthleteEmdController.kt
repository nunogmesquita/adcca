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
import pt.adcca.controller.dto.EmdRequest
import pt.adcca.controller.dto.EmdResponse
import pt.adcca.service.EmdService
import pt.adcca.service.PhysicalAccessService

/** The EMD is club paperwork as much as a coach's concern: the admin records it too. */
@RestController
@RequestMapping("/api/v1/coach/athletes/{athleteId}/emd")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class AthleteEmdController(
    private val access: PhysicalAccessService,
    private val emd: EmdService,
) {

    @GetMapping
    fun get(@AuthenticationPrincipal jwt: Jwt?, @PathVariable athleteId: UUID): EmdResponse {
        // Health data, like injuries: whoever reads the current squad's team and the admin, not past seasons'.
        access.forReadingPaperwork(jwt, athleteId)
        return emd.get(athleteId)
    }

    @PutMapping
    fun save(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable athleteId: UUID,
        @Valid @RequestBody request: EmdRequest,
    ): EmdResponse = emd.save(athleteId, access.forPaperwork(jwt, athleteId), request)
}
