package pt.adcca.config

import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.boot.test.context.runner.ApplicationContextRunner
import org.springframework.context.ApplicationContext
import org.springframework.scheduling.config.TaskManagementConfigUtils

/** Invoices, reminders and the hourly sign of life all hang on this, and nothing else sets it in production. */
class SchedulingConfigurationTest {

    private val contextRunner =
        ApplicationContextRunner().withUserConfiguration(SchedulingConfiguration::class.java)

    private fun runsJobs(context: ApplicationContext) =
        context.containsBean(TaskManagementConfigUtils.SCHEDULED_ANNOTATION_PROCESSOR_BEAN_NAME)

    @Test
    fun `scheduled jobs run unless they are switched off`() {
        contextRunner.run { assertTrue(runsJobs(it)) }
        contextRunner.withPropertyValues("app.scheduling.enabled=false").run { assertFalse(runsJobs(it)) }
    }
}
