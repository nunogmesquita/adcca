package pt.adcca.controller

import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestHeader
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.WhatsNewReadRequest
import pt.adcca.controller.dto.WhatsNewReadResponse
import pt.adcca.service.ParentVerificationTokenService
import pt.adcca.service.WhatsNewPortal
import pt.adcca.service.WhatsNewReadService
import pt.adcca.service.parentportal.ParentPortalAuth

/**
 * How far the signed-in person has read the "Novidades" of a portal. The account always comes from
 * the sign-in, never from the request, so nobody reads or changes another person's.
 */
@RestController
@RequestMapping("/api/v1")
class WhatsNewController(
    private val reads: WhatsNewReadService,
    private val parentAuth: ParentPortalAuth,
) {

    @GetMapping("/admin/whats-new/read")
    @PreAuthorize("hasRole('ADMIN')")
    fun adminRead(@AuthenticationPrincipal jwt: Jwt?) = lastRead(accountOf(jwt), WhatsNewPortal.ADMIN)

    @PutMapping("/admin/whats-new/read")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun markAdminRead(@AuthenticationPrincipal jwt: Jwt?, @Valid @RequestBody request: WhatsNewReadRequest) =
        reads.markRead(accountOf(jwt), WhatsNewPortal.ADMIN, request.lastEntry)

    /** By account, not by coach record: an admin who doesn't coach can open the coach portal too. */
    @GetMapping("/coach/whats-new/read")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    fun coachRead(@AuthenticationPrincipal jwt: Jwt?) = lastRead(accountOf(jwt), WhatsNewPortal.COACH)

    @PutMapping("/coach/whats-new/read")
    @PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun markCoachRead(@AuthenticationPrincipal jwt: Jwt?, @Valid @RequestBody request: WhatsNewReadRequest) =
        reads.markRead(accountOf(jwt), WhatsNewPortal.COACH, request.lastEntry)

    @GetMapping("/parent/whats-new/read")
    fun parentRead(@RequestHeader(PARENT_HEADER, required = false) token: String?) =
        lastRead(parentAccount(token), WhatsNewPortal.PARENT)

    @PutMapping("/parent/whats-new/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun markParentRead(
        @RequestHeader(PARENT_HEADER, required = false) token: String?,
        @Valid @RequestBody request: WhatsNewReadRequest,
    ) = reads.markRead(parentAccount(token), WhatsNewPortal.PARENT, request.lastEntry)

    private fun lastRead(account: String, portal: WhatsNewPortal) =
        WhatsNewReadResponse(reads.lastRead(account, portal))

    /** Without a token only on a developer's machine: everywhere else the security chain demands one. */
    private fun accountOf(jwt: Jwt?): String = jwt?.subject ?: LOCAL_ACCOUNT

    private fun parentAccount(token: String?): String = parentAuth.parent(token).id!!.toString()

    private companion object {
        const val PARENT_HEADER = ParentVerificationTokenService.HEADER
        const val LOCAL_ACCOUNT = "local"
    }
}
