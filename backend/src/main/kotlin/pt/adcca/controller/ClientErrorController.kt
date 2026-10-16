package pt.adcca.controller

import jakarta.validation.Valid
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestHeader
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.ClientErrorRequest
import pt.adcca.service.ClientErrorService

/** Public endpoint the SPA posts crashes to; rate-limited in PublicRateLimitFilter. */
@RestController
@RequestMapping("/api/v1/client-errors")
class ClientErrorController(
    private val clientErrorService: ClientErrorService,
) {

    @PostMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun report(
        @Valid @RequestBody request: ClientErrorRequest,
        @RequestHeader(HttpHeaders.USER_AGENT, required = false) userAgent: String?,
    ) {
        clientErrorService.report(request, userAgent)
    }
}
