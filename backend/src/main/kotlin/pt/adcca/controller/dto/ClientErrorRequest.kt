package pt.adcca.controller.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Size

/**
 * A crash reported by the SPA. Everything is length-capped here because the endpoint is public,
 * and everything is treated as untrusted text by ClientErrorService.
 */
data class ClientErrorRequest(

    @field:NotBlank
    @field:Size(max = ClientErrorRequest.MAX_MESSAGE)
    val message: String,

    @field:Size(max = ClientErrorRequest.MAX_STACK)
    val stack: String? = null,

    /** Route the user was on; the SPA strips the query string and ids, the server does it again. */
    @field:Size(max = ClientErrorRequest.MAX_PATH)
    val path: String? = null,

    /** Where the SPA caught it: the React error boundary, window.onerror or an unhandled rejection. */
    @field:Pattern(regexp = "^(boundary|window|promise)$")
    val source: String? = null,
) {
    companion object {
        const val MAX_MESSAGE = 500
        const val MAX_STACK = 4000
        const val MAX_PATH = 300
    }
}
