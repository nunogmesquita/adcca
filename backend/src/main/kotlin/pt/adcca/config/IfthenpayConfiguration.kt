package pt.adcca.config

import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.web.client.RestClient

@Configuration
@EnableConfigurationProperties(IfthenpayProperties::class)
class IfthenpayConfiguration {

    @Bean
    fun ifthenpayRestClient(): RestClient {
        return RestClient.builder()
            .defaultHeader("Content-Type", "application/json")
            .build()
    }
}
