package pt.adcca.config

import org.springframework.boot.context.properties.ConfigurationProperties

/** Per-client limits on public endpoints that send email or create records. */
@ConfigurationProperties(prefix = "app.rate-limit")
data class RateLimitProperties(
    val enabled: Boolean = true,
)
