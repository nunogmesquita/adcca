package pt.adcca.config

import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.http.MediaType
import org.springframework.http.client.SimpleClientHttpRequestFactory
import org.springframework.web.client.RestClient
import java.time.Duration

@Configuration
@EnableConfigurationProperties(IfthenpayProperties::class)
class IfthenpayConfiguration {

    @Bean
    fun ifthenpayRestClient(): RestClient {
        // Bounded connect/read timeouts so a hung ifthenpay endpoint cannot block the invoice job.
        val requestFactory = SimpleClientHttpRequestFactory().apply {
            setConnectTimeout(Duration.ofSeconds(CONNECT_TIMEOUT_SECONDS))
            setReadTimeout(Duration.ofSeconds(READ_TIMEOUT_SECONDS))
        }
        return RestClient.builder()
            .requestFactory(requestFactory)
            .defaultHeader("Content-Type", MediaType.APPLICATION_JSON_VALUE)
            .build()
    }

    private companion object {
        const val CONNECT_TIMEOUT_SECONDS = 5L
        const val READ_TIMEOUT_SECONDS = 15L
    }
}
