package pt.adcca.controller

import java.time.Duration
import java.time.LocalDate
import org.springframework.http.CacheControl
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.AgendaResponse
import pt.adcca.service.AgendaService

/** The public games agenda of the home page and /agenda. Open to everyone; no personal data. */
@RestController
@RequestMapping("/api/v1/agenda")
class AgendaController(private val service: AgendaService) {

    @GetMapping
    fun agenda(
        @RequestParam(required = false) week: LocalDate?,
        @RequestParam(required = false) sport: String?,
    ): ResponseEntity<AgendaResponse> {
        val agenda = service.agenda(week, sport)
        // A running game refreshes every 30 s on the page, so its answer may only be cached briefly.
        val maxAge = if (agenda.anyLive) LIVE_MAX_AGE else MAX_AGE
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(maxAge).cachePublic()).body(agenda)
    }

    private companion object {
        val MAX_AGE: Duration = Duration.ofSeconds(60)
        val LIVE_MAX_AGE: Duration = Duration.ofSeconds(15)
    }
}
