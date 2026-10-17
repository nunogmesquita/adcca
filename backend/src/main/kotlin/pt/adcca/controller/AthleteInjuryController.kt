package pt.adcca.controller

import jakarta.validation.Valid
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
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.InjuryRequest
import pt.adcca.controller.dto.InjuryResponse
import pt.adcca.error.ForbiddenException
import pt.adcca.error.Messages
import pt.adcca.service.InjuryService
import pt.adcca.service.PhysicalAccessService

/** An athlete's injury log. Coaches of their current squad write; whoever may see the history reads. */
@RestController
@RequestMapping("/api/v1/coach/athletes/{athleteId}/injuries")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class AthleteInjuryController(
    private val access: PhysicalAccessService,
    private val injuries: InjuryService,
) {

    @GetMapping
    fun list(@AuthenticationPrincipal jwt: Jwt?, @PathVariable athleteId: UUID): List<InjuryResponse> {
        // Injuries are not tied to a season, so only those who see every season see them.
        if (!access.forReading(jwt, athleteId).scope.allSeasons) {
            throw ForbiddenException(Messages.ATHLETE_HISTORY_FORBIDDEN)
        }
        return injuries.list(athleteId)
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun start(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable athleteId: UUID,
        @Valid @RequestBody request: InjuryRequest,
    ): InjuryResponse = injuries.start(athleteId, access.forWriting(jwt, athleteId).coachId!!, request)

    @PutMapping("/{injuryId}")
    fun update(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable athleteId: UUID,
        @PathVariable injuryId: UUID,
        @Valid @RequestBody request: InjuryRequest,
    ): InjuryResponse = injuries.update(athleteId, injuryId, access.forWriting(jwt, athleteId).coachId!!, request)

    @DeleteMapping("/{injuryId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun delete(@AuthenticationPrincipal jwt: Jwt?, @PathVariable athleteId: UUID, @PathVariable injuryId: UUID) {
        access.forWriting(jwt, athleteId)
        injuries.delete(athleteId, injuryId)
    }
}
