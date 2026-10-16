package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.CopyFunctionDocRequest
import pt.adcca.controller.dto.FunctionDocResponse
import pt.adcca.controller.dto.FunctionDocSourceResponse
import pt.adcca.controller.dto.SaveFunctionDocRequest
import pt.adcca.error.NotFoundException
import pt.adcca.model.enums.FunctionDocKind
import pt.adcca.service.CoachAuthService
import pt.adcca.service.FunctionDocService

/** A team's "Funções de jogo" (kind `game`) and "Funções de treino" (kind `training`). */
@RestController
@RequestMapping("/api/v1/admin/coaches/my-teams/{teamId}/functions/{kind}")
class FunctionDocController(
    private val coachAuthService: CoachAuthService,
    private val functionDocService: FunctionDocService,
) {

    @GetMapping
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun get(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable kind: String,
        @RequestParam(required = false) eventId: UUID?,
    ): FunctionDocResponse =
        functionDocService.get(teamId, kindOf(kind), coachAuthService.resolveCoach(jwt).id!!, eventId)

    @PutMapping
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun save(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable kind: String,
        @RequestParam(required = false) eventId: UUID?,
        @Valid @RequestBody request: SaveFunctionDocRequest,
    ): FunctionDocResponse =
        functionDocService.save(teamId, kindOf(kind), coachAuthService.resolveCoach(jwt).id!!, request, eventId)

    /** Removes a game's own version of the document; the game then uses the team's. */
    @DeleteMapping("/override")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun deleteOverride(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable kind: String,
        @RequestParam eventId: UUID,
    ) = functionDocService.deleteOverride(teamId, kindOf(kind), coachAuthService.resolveCoach(jwt).id!!, eventId)

    @GetMapping("/sources")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun sources(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable kind: String,
    ): List<FunctionDocSourceResponse> =
        functionDocService.sources(teamId, kindOf(kind), coachAuthService.resolveCoach(jwt).id!!)

    @PostMapping("/copy")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun copy(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable teamId: UUID,
        @PathVariable kind: String,
        @Valid @RequestBody request: CopyFunctionDocRequest,
    ): FunctionDocResponse = functionDocService.copyFrom(
        teamId,
        kindOf(kind),
        coachAuthService.resolveCoach(jwt).id!!,
        request.sourceTeamId!!,
    )

    private fun kindOf(path: String): FunctionDocKind =
        FunctionDocKind.entries.firstOrNull { it.name.equals(path, ignoreCase = true) }
            ?: throw NotFoundException("Documento desconhecido: $path")
}
