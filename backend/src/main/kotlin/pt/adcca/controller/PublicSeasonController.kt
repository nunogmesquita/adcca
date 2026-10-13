package pt.adcca.controller

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.ActiveSeasonResponse
import pt.adcca.service.SeasonService

@RestController
@RequestMapping("/api/v1/seasons")
class PublicSeasonController(
    private val seasonService: SeasonService,
) {

    @GetMapping("/active")
    fun getActiveSeason(): ActiveSeasonResponse {
        val season = seasonService.getActiveSeason()
        return ActiveSeasonResponse(name = season.name)
    }
}
