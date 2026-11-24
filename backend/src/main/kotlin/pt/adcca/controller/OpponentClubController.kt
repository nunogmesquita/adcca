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
import pt.adcca.controller.dto.ClubCrestUploadRequest
import pt.adcca.controller.dto.MergeClubsRequest
import pt.adcca.controller.dto.OpponentClubRequest
import pt.adcca.controller.dto.OpponentClubResponse
import pt.adcca.controller.dto.UploadUrlResponse
import pt.adcca.service.CoachAuthService
import pt.adcca.service.OpponentClubService

/** The opponent clubs list, kept together by admins and coaches. */
@RestController
@RequestMapping("/api/v1/coach/opponent-clubs")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class OpponentClubController(
    private val coachAuthService: CoachAuthService,
    private val service: OpponentClubService,
) {

    /** The coach's name, or "Direção" for an admin without a coach record. */
    private fun who(jwt: Jwt?): String = coachAuthService.findCoach(jwt)?.name ?: ADMIN_NAME

    @GetMapping
    fun list(): List<OpponentClubResponse> = service.list()

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun create(
        @AuthenticationPrincipal jwt: Jwt?,
        @Valid @RequestBody request: OpponentClubRequest,
    ): OpponentClubResponse = service.create(request, who(jwt))

    @PutMapping("/{id}")
    fun update(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable id: UUID,
        @Valid @RequestBody request: OpponentClubRequest,
    ): OpponentClubResponse = service.update(id, request, who(jwt))

    // Clubs are shared by every team's games: removing or merging one is the direção's call.
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    fun delete(@PathVariable id: UUID) = service.delete(id)

    @PostMapping("/{id}/merge")
    @PreAuthorize("hasRole('ADMIN')")
    fun merge(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable id: UUID,
        @RequestBody request: MergeClubsRequest,
    ): OpponentClubResponse = service.merge(id, request.intoId, who(jwt))

    @PostMapping("/{id}/crest/upload-url")
    fun crestUploadUrl(
        @PathVariable id: UUID,
        @Valid @RequestBody request: ClubCrestUploadRequest,
    ): UploadUrlResponse = service.requestCrestUpload(id, request)

    @PostMapping("/{id}/crest/{documentId}/confirm")
    fun confirmCrest(
        @AuthenticationPrincipal jwt: Jwt?,
        @PathVariable id: UUID,
        @PathVariable documentId: UUID,
    ): OpponentClubResponse = service.confirmCrest(id, documentId, who(jwt))

    @DeleteMapping("/{id}/crest")
    fun removeCrest(@AuthenticationPrincipal jwt: Jwt?, @PathVariable id: UUID): OpponentClubResponse =
        service.removeCrest(id, who(jwt))

    companion object {
        const val ADMIN_NAME = "Direção"
    }
}
