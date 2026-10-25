package pt.adcca.controller

import java.time.LocalDate
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import pt.adcca.config.BusinessTime
import pt.adcca.controller.dto.ActiveSeasonResponse
import pt.adcca.service.SeasonService
import pt.adcca.service.cc.CcExpiryService

@RestController
@RequestMapping("/api/v1/seasons")
class PublicSeasonController(
    private val seasonService: SeasonService,
) {

    @GetMapping("/active")
    fun getActiveSeason(): ActiveSeasonResponse {
        val season = seasonService.getActiveSeason()
        val endDate = CcExpiryService.seasonEndDate(
            season.name,
            CcExpiryService.SEASON_END,
            LocalDate.now(BusinessTime.ZONE_ID),
        )
        return ActiveSeasonResponse(name = season.name, endDate = endDate.toString())
    }
}
