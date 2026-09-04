package pt.adcca.controller

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.SchedulesContentResponse
import pt.adcca.model.AssociationSettings
import pt.adcca.repository.AssociationSettingsRepository

/**
 * Public, unauthenticated endpoint exposing only the admin-controlled content
 * needed to render the public schedules page: discount percentages and the
 * free-text info bullets. Does NOT expose any other AssociationSettings field
 * (payment day, cumulative flags, birthday email, etc).
 */
@RestController
@RequestMapping("/api/v1/schedules-content")
class SchedulesContentController(
    private val settingsRepository: AssociationSettingsRepository,
) {

    @GetMapping
    fun getSchedulesContent(): SchedulesContentResponse {
        val settings = settingsRepository.findById(1L)
            .orElseGet { settingsRepository.save(AssociationSettings()) }
        return SchedulesContentResponse(
            siblingDiscount = settings.siblingDiscount,
            multiActivityDiscount = settings.multiActivityDiscount,
            infoItems = settings.schedulesInfoItems,
        )
    }
}
