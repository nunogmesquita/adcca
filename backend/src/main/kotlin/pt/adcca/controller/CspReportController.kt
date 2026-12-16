package pt.adcca.controller

import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestHeader
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.service.CspReportService

/**
 * Where browsers send Content-Security-Policy violations (the policy's `report-uri` and
 * `report-to`). Public, like the browser that sends them; rate-limited in PublicRateLimitFilter.
 */
@RestController
@RequestMapping("/api/v1/csp-reports")
class CspReportController(
    private val cspReportService: CspReportService,
) {

    @PostMapping(consumes = [CSP_REPORT, REPORTS_JSON, MediaType.APPLICATION_JSON_VALUE])
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun report(
        @RequestBody body: String,
        @RequestHeader(HttpHeaders.USER_AGENT, required = false) userAgent: String?,
    ) {
        cspReportService.report(body, userAgent)
    }

    private companion object {
        /** What `report-uri` sends. */
        const val CSP_REPORT = "application/csp-report"

        /** What `report-to` (the Reporting API) sends. */
        const val REPORTS_JSON = "application/reports+json"
    }
}
