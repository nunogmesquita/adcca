package pt.adcca.controller

import java.util.UUID
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.PhysicalReportResponse
import pt.adcca.service.PhysicalAccessService
import pt.adcca.service.PhysicalReportService

/** The physical report of an athlete, for whoever may see their history. */
@RestController
@RequestMapping("/api/v1/coach/athletes/{athleteId}/physical-report")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class AthletePhysicalReportController(
    private val access: PhysicalAccessService,
    private val reports: PhysicalReportService,
) {

    @GetMapping
    fun report(@AuthenticationPrincipal jwt: Jwt?, @PathVariable athleteId: UUID): PhysicalReportResponse =
        reports.report(athleteId, access.forReading(jwt, athleteId).scope)
}
