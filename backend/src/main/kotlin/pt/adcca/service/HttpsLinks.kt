package pt.adcca.service

import java.net.URI
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages

/**
 * Links that end up in an `href` (game media, news, WhatsApp groups) must be https with a host.
 * Anything else, `javascript:` and `data:` included, is rejected before it is stored.
 */
object HttpsLinks {

    /** The trimmed link; throws when it is missing or not https. */
    fun required(url: String?): String {
        val trimmed = url?.trim().orEmpty()
        val uri = runCatching { URI(trimmed) }.getOrNull()
        if (uri == null || uri.scheme != "https" || uri.host.isNullOrBlank()) {
            throw BadRequestException(Messages.MEDIA_URL_INVALID)
        }
        return trimmed
    }

    /** Null for a blank link, otherwise as [required]. */
    fun optional(url: String?): String? = url?.trim()?.ifBlank { null }?.let(::required)
}
