package pt.adcca.config

import java.time.Clock
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration

/**
 * The one clock the services read "today" and "now" from, in Lisbon time. Tests swap it for a fixed
 * one, so month ends, 31 July and holidays don't depend on the day the build runs.
 */
@Configuration
class ClockConfiguration {
    @Bean
    fun clock(): Clock = Clock.system(BusinessTime.ZONE_ID)
}
