package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.CalendarLinkResponse
import pt.adcca.controller.dto.UpdateCalendarLinkRequest
import pt.adcca.controller.dto.UpdateWhatsAppLinkRequest
import pt.adcca.controller.dto.WhatsAppLinkResponse
import pt.adcca.model.Activity
import pt.adcca.repository.ActivityRepository
import pt.adcca.service.ActivityService
import pt.adcca.service.HttpsLinks
import pt.adcca.service.SeasonService
import pt.adcca.service.trimToNull

/** The links each activity keeps for its families, listed and edited in Configurações. */
@RestController
@RequestMapping("/api/v1/admin")
class AdminActivityLinksController(
    private val activityService: ActivityService,
    private val seasonService: SeasonService,
    private val activityRepository: ActivityRepository,
) {

    @GetMapping("/activities/whatsapp-links")
    @Transactional(readOnly = true)
    fun getWhatsAppLinks(
        @RequestParam(required = false) season: String?,
    ): List<WhatsAppLinkResponse> {
        val targetSeason = season ?: seasonService.getActiveSeason().name
        return activityService.getActivitiesBySeason(targetSeason).map {
            WhatsAppLinkResponse(
                activityId = it.id.toString(),
                sport = it.sport,
                level = it.level,
                season = it.season,
                whatsappGroupLink = it.whatsappGroupLink,
            )
        }
    }

    @PutMapping("/activities/{id}/whatsapp-link")
    @PreAuthorize("hasRole('ADMIN')")
    fun updateWhatsAppLink(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateWhatsAppLinkRequest,
    ): WhatsAppLinkResponse {
        val activity = activityService.getActivityById(id)
        activity.whatsappGroupLink = request.whatsappGroupLink.trimToNull()
        activityRepository.save(activity)
        return WhatsAppLinkResponse(
            activityId = activity.id.toString(),
            sport = activity.sport,
            level = activity.level,
            season = activity.season,
            whatsappGroupLink = activity.whatsappGroupLink,
        )
    }

    @GetMapping("/activities/calendar-links")
    @Transactional(readOnly = true)
    fun getCalendarLinks(
        @RequestParam(required = false) season: String?,
    ): List<CalendarLinkResponse> {
        val targetSeason = season ?: seasonService.getActiveSeason().name
        return activityService.getActivitiesBySeason(targetSeason).map { it.toCalendarLink() }
    }

    /** Same rule as the activity form: blank clears it, anything else must be an https link. */
    @PutMapping("/activities/{id}/calendar-link")
    @PreAuthorize("hasRole('ADMIN')")
    fun updateCalendarLink(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateCalendarLinkRequest,
    ): CalendarLinkResponse {
        val activity = activityService.getActivityById(id)
        activity.googleCalendarLink = HttpsLinks.optional(request.googleCalendarLink)
        return activityRepository.save(activity).toCalendarLink()
    }

    private fun Activity.toCalendarLink() = CalendarLinkResponse(
        activityId = id.toString(),
        sport = sport,
        level = level,
        season = season,
        googleCalendarLink = googleCalendarLink,
    )
}
