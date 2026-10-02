package pt.adcca.config

import com.google.api.client.googleapis.javanet.GoogleNetHttpTransport
import com.google.api.client.json.gson.GsonFactory
import com.google.api.services.calendar.Calendar
import com.google.api.services.calendar.CalendarScopes
import com.google.auth.http.HttpCredentialsAdapter
import com.google.auth.oauth2.GoogleCredentials
import java.io.ByteArrayInputStream
import org.slf4j.LoggerFactory
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import software.amazon.awssdk.services.ssm.SsmClient
import software.amazon.awssdk.services.ssm.model.GetParameterRequest

@Configuration
@EnableConfigurationProperties(GoogleCalendarProperties::class)
class GoogleCalendarConfiguration {

    private val log = LoggerFactory.getLogger(GoogleCalendarConfiguration::class.java)

    @Bean
    @ConditionalOnProperty("app.google-calendar.enabled", havingValue = "true")
    fun googleCalendarClient(
        properties: GoogleCalendarProperties,
        ssmClient: SsmClient,
    ): Calendar {
        log.info("Google Calendar integration enabled — loading credentials from SSM Parameter Store")

        val parameterValue = ssmClient.getParameter(
            GetParameterRequest.builder()
                .name(properties.credentialsParameterName)
                .withDecryption(true)
                .build(),
        ).parameter().value()

        val credentials = GoogleCredentials
            .fromStream(ByteArrayInputStream(parameterValue.toByteArray()))
            .createScoped(listOf(CalendarScopes.CALENDAR))

        val httpTransport = GoogleNetHttpTransport.newTrustedTransport()
        val jsonFactory = GsonFactory.getDefaultInstance()

        return Calendar.Builder(httpTransport, jsonFactory, HttpCredentialsAdapter(credentials))
            .setApplicationName(properties.applicationName)
            .build()
    }

    @Bean
    @ConditionalOnProperty("app.google-calendar.enabled", havingValue = "true")
    fun ssmClient(): SsmClient {
        return SsmClient.builder().build()
    }
}
