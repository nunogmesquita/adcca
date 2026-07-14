package pt.adcca.config

import org.springframework.boot.context.properties.ConfigurationProperties

@ConfigurationProperties(prefix = "web.cors")
data class CorsProperties(
    val allowedOrigins: List<String> = emptyList(),
)
