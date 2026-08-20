package pt.adcca.controller

import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import org.springframework.security.access.prepost.PreAuthorize
import pt.adcca.controller.dto.InviteAdminRequest
import pt.adcca.controller.dto.SettingsResponse
import pt.adcca.controller.dto.UpdateSettingsRequest
import pt.adcca.model.AssociationSettings
import pt.adcca.repository.AssociationSettingsRepository
import pt.adcca.service.CognitoService

@RestController
@RequestMapping("/api/v1/admin/settings")
@PreAuthorize("hasRole('ADMIN')")
class SettingsController(
    private val settingsRepository: AssociationSettingsRepository,
    private val cognitoService: CognitoService,
) {

    @GetMapping
    fun getSettings(): SettingsResponse {
        val s = settingsRepository.findById(1L)
            .orElseGet { settingsRepository.save(AssociationSettings()) }
        return s.toResponse()
    }

    @PutMapping
    fun updateSettings(@Valid @RequestBody request: UpdateSettingsRequest): SettingsResponse {
        val s = settingsRepository.findById(1L)
            .orElseGet { settingsRepository.save(AssociationSettings()) }
        s.siblingDiscount = request.siblingDiscount
        s.multiActivityDiscount = request.multiActivityDiscount
        s.coachChildDiscount = request.coachChildDiscount
        s.siblingMultiActivityCumulative = request.siblingMultiActivityCumulative
        s.siblingCoachChildCumulative = request.siblingCoachChildCumulative
        s.multiActivityCoachChildCumulative = request.multiActivityCoachChildCumulative
        s.paymentDayOfMonth = request.paymentDayOfMonth
        s.birthdayEmailEnabled = request.birthdayEmailEnabled
        return settingsRepository.save(s).toResponse()
    }

    @PostMapping("/admins")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun inviteAdmin(@Valid @RequestBody request: InviteAdminRequest) {
        cognitoService.inviteAdminAccount(request.email)
    }
}

private fun AssociationSettings.toResponse() = SettingsResponse(
    siblingDiscount = siblingDiscount,
    multiActivityDiscount = multiActivityDiscount,
    coachChildDiscount = coachChildDiscount,
    siblingMultiActivityCumulative = siblingMultiActivityCumulative,
    siblingCoachChildCumulative = siblingCoachChildCumulative,
    multiActivityCoachChildCumulative = multiActivityCoachChildCumulative,
    paymentDayOfMonth = paymentDayOfMonth,
    birthdayEmailEnabled = birthdayEmailEnabled,
)
