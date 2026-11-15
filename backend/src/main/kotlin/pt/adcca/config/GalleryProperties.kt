package pt.adcca.config

import org.springframework.boot.context.properties.ConfigurationProperties

/**
 * Where gallery photos and videos are served from.
 *
 * With [cloudfrontSecretId] set (prod), links point at [mediaBaseUrl] (the site's own CloudFront,
 * which serves `galeria-media/` straight from the documents bucket) and carry a CloudFront signature
 * made with the key held in that secret. Without it (local, tests) they are plain presigned S3 links.
 */
@ConfigurationProperties(prefix = "app.gallery")
data class GalleryProperties(
    val mediaBaseUrl: String? = null,
    val cloudfrontSecretId: String? = null,
    /** Links stay the same for this long, so browsers and CloudFront reuse what they downloaded. */
    val linkWindowHours: Long = DEFAULT_LINK_WINDOW_HOURS,
) {
    private companion object {
        const val DEFAULT_LINK_WINDOW_HOURS = 6L
    }
}
