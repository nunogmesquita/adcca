package pt.adcca.config

import java.time.Duration
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.http.client.SimpleClientHttpRequestFactory
import org.springframework.web.client.RestClient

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
            // No default Content-Type: the JSON bodies set their own, and the List of Payments GET
            // answers 500 "Invalid request" when it is told the request is JSON.
            .requestFactory(requestFactory)
            .build()
    }

    private companion object {
        const val CONNECT_TIMEOUT_SECONDS = 5L
        const val READ_TIMEOUT_SECONDS = 15L
    }
}
