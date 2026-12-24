package pt.adcca.controller

import jakarta.validation.Valid
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.MAX_SCHEDULES_INFO_ITEM_LENGTH
import pt.adcca.controller.dto.SettingsResponse
import pt.adcca.controller.dto.UpdateSettingsRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.AssociationSettings
import pt.adcca.repository.AssociationSettingsRepository

@RestController
@RequestMapping("/api/v1/admin/settings")
@PreAuthorize("hasRole('ADMIN')")
class SettingsController(
    private val settingsRepository: AssociationSettingsRepository,
) {

    @GetMapping
    fun getSettings(): SettingsResponse {
        return getOrCreateSettings().toResponse()
    }

    @PutMapping
    fun updateSettings(@Valid @RequestBody request: UpdateSettingsRequest): SettingsResponse {
        val s = getOrCreateSettings()
        s.siblingDiscount = request.siblingDiscount
        s.multiActivityDiscount = request.multiActivityDiscount
        s.coachChildDiscount = request.coachChildDiscount
        s.siblingMultiActivityCumulative = request.siblingMultiActivityCumulative
        s.siblingCoachChildCumulative = request.siblingCoachChildCumulative
        s.multiActivityCoachChildCumulative = request.multiActivityCoachChildCumulative
        request.educatorChildDiscount?.let { s.educatorChildDiscount = it }
        request.siblingEducatorChildCumulative?.let { s.siblingEducatorChildCumulative = it }
        request.multiActivityEducatorChildCumulative?.let { s.multiActivityEducatorChildCumulative = it }
        request.coachChildEducatorChildCumulative?.let { s.coachChildEducatorChildCumulative = it }
        s.paymentDayOfMonth = request.paymentDayOfMonth
        s.paymentDueDays = request.paymentDueDays
        s.paymentGraceDays = request.paymentGraceDays
        s.paymentReminderIntervalDays = request.paymentReminderIntervalDays
        request.invoicesOnPaymentPage?.let { s.invoicesOnPaymentPage = it }
        s.birthdayEmailEnabled = request.birthdayEmailEnabled
        s.schedulesInfoItems = request.schedulesInfoItems
            .map { it.trim() }
            .filter { it.isNotEmpty() }
            .onEach {
                if (it.length > MAX_SCHEDULES_INFO_ITEM_LENGTH) {
                    throw BadRequestException(
                        Messages.SCHEDULES_INFO_ITEM_TOO_LONG.format(MAX_SCHEDULES_INFO_ITEM_LENGTH),
                    )
                }
            }
        return settingsRepository.save(s).toResponse()
    }

    private fun getOrCreateSettings(): AssociationSettings =
        settingsRepository.findById(1L)
            .orElseGet { settingsRepository.save(AssociationSettings()) }
}

private fun AssociationSettings.toResponse() = SettingsResponse(
    siblingDiscount = siblingDiscount,
    multiActivityDiscount = multiActivityDiscount,
    coachChildDiscount = coachChildDiscount,
    siblingMultiActivityCumulative = siblingMultiActivityCumulative,
    siblingCoachChildCumulative = siblingCoachChildCumulative,
    multiActivityCoachChildCumulative = multiActivityCoachChildCumulative,
    educatorChildDiscount = educatorChildDiscount,
    siblingEducatorChildCumulative = siblingEducatorChildCumulative,
    multiActivityEducatorChildCumulative = multiActivityEducatorChildCumulative,
    coachChildEducatorChildCumulative = coachChildEducatorChildCumulative,
    paymentDayOfMonth = paymentDayOfMonth,
    paymentDueDays = paymentDueDays,
    paymentGraceDays = paymentGraceDays,
    paymentReminderIntervalDays = paymentReminderIntervalDays,
    invoicesOnPaymentPage = invoicesOnPaymentPage,
    birthdayEmailEnabled = birthdayEmailEnabled,
    schedulesInfoItems = schedulesInfoItems,
)
