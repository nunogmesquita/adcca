package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.BlackoutRequest
import pt.adcca.controller.dto.BlackoutResponse
import pt.adcca.service.SeasonBlackoutService

/** Club-wide holidays and school breaks, set by the admin. Coaches read them through their team calendar. */
@RestController
@RequestMapping("/api/v1/admin/season-blackouts")
@PreAuthorize("hasRole('ADMIN')")
class SeasonBlackoutController(private val service: SeasonBlackoutService) {

    @GetMapping
    fun list(@RequestParam season: String): List<BlackoutResponse> = service.list(season)

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun create(
        @RequestParam season: String,
        @Valid @RequestBody request: BlackoutRequest,
    ): BlackoutResponse = service.create(season, request)

    @PutMapping("/{id}")
    fun update(@PathVariable id: UUID, @Valid @RequestBody request: BlackoutRequest): BlackoutResponse =
        service.update(id, request)

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun delete(@PathVariable id: UUID) = service.delete(id)
}
