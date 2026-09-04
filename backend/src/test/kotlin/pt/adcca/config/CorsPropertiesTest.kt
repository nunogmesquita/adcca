package pt.adcca.config

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.boot.autoconfigure.context.ConfigurationPropertiesAutoConfiguration
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.boot.test.context.runner.ApplicationContextRunner

class CorsPropertiesTest {

    private val contextRunner =
        ApplicationContextRunner()
            .withConfiguration(org.springframework.boot.autoconfigure.AutoConfigurations.of(ConfigurationPropertiesAutoConfiguration::class.java))
            .withUserConfiguration(TestConfig::class.java)

    @EnableConfigurationProperties(CorsProperties::class)
    private class TestConfig

    @Test
    fun `Should bind a comma-separated string to the allowed origins list`() {
        contextRunner
            .withPropertyValues("web.cors.allowed-origins=https://a.cloudfront.net,https://b.example.com")
            .run { context ->
                val props = context.getBean(CorsProperties::class.java)
                assertEquals(listOf("https://a.cloudfront.net", "https://b.example.com"), props.allowedOrigins)
            }
    }

    @Test
    fun `Should bind a single origin`() {
        contextRunner
            .withPropertyValues("web.cors.allowed-origins=https://only.cloudfront.net")
            .run { context ->
                val props = context.getBean(CorsProperties::class.java)
                assertEquals(listOf("https://only.cloudfront.net"), props.allowedOrigins)
            }
    }

    @Test
    fun `Should default to an empty list when unset`() {
        contextRunner.run { context ->
            val props = context.getBean(CorsProperties::class.java)
            assertEquals(emptyList<String>(), props.allowedOrigins)
        }
    }
}
