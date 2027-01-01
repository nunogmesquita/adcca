package pt.adcca.config

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.springframework.context.annotation.Configuration
import org.springframework.scheduling.annotation.EnableScheduling

/**
 * Runs the `@Scheduled` jobs. Only tests switch them off (app.scheduling.enabled=false): they call the
 * jobs themselves, and one that starts on its own meets the clean-up between two tests.
 */
@Configuration
@EnableScheduling
@ConditionalOnProperty("app.scheduling.enabled", matchIfMissing = true)
class SchedulingConfiguration
