package pt.adcca.controller

import jakarta.validation.Valid
import java.time.DateTimeException
import java.time.MonthDay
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
        // First, so an invalid season end rejects the request before any field is changed.
        applySeasonEnd(s, request)
        s.siblingDiscount = request.siblingDiscount
        s.multiActivityDiscount = request.multiActivityDiscount
        s.coachChildDiscount = request.coachChildDiscount
        s.siblingMultiActivityCumulative = request.siblingMultiActivityCumulative
        s.siblingCoachChildCumulative = request.siblingCoachChildCumulative
        s.multiActivityCoachChildCumulative = request.multiActivityCoachChildCumulative
        s.paymentDayOfMonth = request.paymentDayOfMonth
        s.paymentDueDays = request.paymentDueDays
        s.paymentGraceDays = request.paymentGraceDays
        s.paymentReminderIntervalDays = request.paymentReminderIntervalDays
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

    private fun applySeasonEnd(s: AssociationSettings, request: UpdateSettingsRequest) {
        val month = request.seasonEndMonth ?: s.seasonEndMonth
        val day = request.seasonEndDay ?: s.seasonEndDay
        try {
            MonthDay.of(month, day)
        } catch (_: DateTimeException) {
            throw BadRequestException(Messages.SEASON_END_INVALID)
        }
        s.seasonEndMonth = month
        s.seasonEndDay = day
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
    paymentDayOfMonth = paymentDayOfMonth,
    paymentDueDays = paymentDueDays,
    paymentGraceDays = paymentGraceDays,
    paymentReminderIntervalDays = paymentReminderIntervalDays,
    birthdayEmailEnabled = birthdayEmailEnabled,
    schedulesInfoItems = schedulesInfoItems,
    seasonEndMonth = seasonEndMonth,
    seasonEndDay = seasonEndDay,
)
