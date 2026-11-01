package pt.adcca.controller

import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.ReferencialResponse
import pt.adcca.service.ReferencialService

/** The futsal vocabulary. Read-only: it changes by migration. */
@RestController
@RequestMapping("/api/v1/coach/referencial")
@PreAuthorize("hasAnyRole('COACH', 'ADMIN')")
class ReferencialController(private val service: ReferencialService) {

    @GetMapping
    fun referencial(): ReferencialResponse = service.referencial()
}
