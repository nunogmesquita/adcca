package pt.adcca.controller

import jakarta.validation.Valid
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.InviteAdminRequest
import pt.adcca.controller.dto.UserResponse
import pt.adcca.service.UserManagementService

/** Cognito accounts (admins and coaches), addressed by email. */
@RestController
@RequestMapping("/api/v1/admin/users")
@PreAuthorize("hasRole('ADMIN')")
class UserController(
    private val userManagementService: UserManagementService,
) {

    @GetMapping
    fun listUsers(): List<UserResponse> = userManagementService.listUsers()

    @PostMapping("/invite")
    fun inviteAdmin(
        @AuthenticationPrincipal jwt: Jwt?,
        @Valid @RequestBody request: InviteAdminRequest,
    ): UserResponse = userManagementService.inviteAdmin(request.email, jwt.actorEmail())

    @PostMapping("/{email}/admin")
    fun grantAdmin(@AuthenticationPrincipal jwt: Jwt?, @PathVariable email: String): UserResponse =
        userManagementService.grantAdmin(email, jwt.actorEmail())

    @DeleteMapping("/{email}/admin")
    fun revokeAdmin(@AuthenticationPrincipal jwt: Jwt?, @PathVariable email: String): UserResponse =
        userManagementService.revokeAdmin(email, jwt.actorEmail())

    @PostMapping("/{email}/disable")
    fun disableUser(@AuthenticationPrincipal jwt: Jwt?, @PathVariable email: String): UserResponse =
        userManagementService.disableUser(email, jwt.actorEmail())

    @PostMapping("/{email}/enable")
    fun enableUser(@AuthenticationPrincipal jwt: Jwt?, @PathVariable email: String): UserResponse =
        userManagementService.enableUser(email, jwt.actorEmail())

    @PostMapping("/{email}/resend-invite")
    fun resendInvite(@AuthenticationPrincipal jwt: Jwt?, @PathVariable email: String): UserResponse =
        userManagementService.resendInvite(email, jwt.actorEmail())
}

/** The API receives the Cognito ID token, which carries the email claim. */
private fun Jwt?.actorEmail(): String? = this?.getClaimAsString("email")
