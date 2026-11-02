package pt.adcca.controller

import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.ClubViewResponse
import pt.adcca.service.ClubViewService

/** The read-only, aggregated view of the formation, for the admin. */
@RestController
@PreAuthorize("hasRole('ADMIN')")
class ClubViewController(private val clubView: ClubViewService) {

    @GetMapping("/api/v1/admin/club-view")
    fun view(@RequestParam(required = false) season: String?): ClubViewResponse = clubView.view(season)
}
