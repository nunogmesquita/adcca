package pt.adcca.config

import java.net.URI
import org.springframework.beans.factory.annotation.Value
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.context.annotation.Profile
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider
import software.amazon.awssdk.regions.Region
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient
import software.amazon.awssdk.services.s3.S3Client
import software.amazon.awssdk.services.s3.presigner.S3Presigner
import software.amazon.awssdk.services.sesv2.SesV2Client

@Configuration
@EnableConfigurationProperties(StorageProperties::class)
class AwsConfiguration {

    @Bean
    @Profile("prod")
    fun cognitoClient(@Value($$"${cognito.region}") region: String): CognitoIdentityProviderClient {
        return CognitoIdentityProviderClient.builder()
            .region(Region.of(region))
            .build()
    }

    @Bean
    @Profile("!prod")
    fun localCognitoClient(): CognitoIdentityProviderClient {
        return CognitoIdentityProviderClient.builder()
            .region(Region.EU_WEST_1)
            .build()
    }

    @Bean
    fun s3Client(properties: StorageProperties): S3Client {
        val builder = S3Client.builder()
            .region(Region.of(properties.region))
            .forcePathStyle(properties.endpoint != null)

        properties.endpoint?.let { endpoint ->
            builder.endpointOverride(URI.create(endpoint))
            builder.credentialsProvider(localCredentials())
        }

        return builder.build()
    }

    @Bean
    fun s3Presigner(properties: StorageProperties): S3Presigner {
        val builder = S3Presigner.builder()
            .region(Region.of(properties.region))

        properties.endpoint?.let { endpoint ->
            builder.endpointOverride(URI.create(endpoint))
            builder.credentialsProvider(localCredentials())
        }

        return builder.build()
    }

    private fun localCredentials(): StaticCredentialsProvider {
        return StaticCredentialsProvider.create(
            AwsBasicCredentials.create("local", "local"),
        )
    }

    @Bean
    @Profile("prod")
    fun sesClient(@Value($$"${cognito.region}") region: String): SesV2Client {
        // Bounded, so a slow SES never holds a sending thread for the SDK's open-ended default.
        return SesV2Client.builder()
            .region(Region.of(region))
            .overrideConfiguration { it.apiCallTimeout(SES_CALL_TIMEOUT).apiCallAttemptTimeout(SES_ATTEMPT_TIMEOUT) }
            .build()
    }

    @Bean
    @Profile("!prod")
    fun localSesClient(properties: StorageProperties): SesV2Client {
        val builder = SesV2Client.builder()
            .region(Region.of(properties.region))

        properties.endpoint?.let { endpoint ->
            builder.endpointOverride(URI.create(endpoint))
            builder.credentialsProvider(localCredentials())
        }

        return builder.build()
    }

    private companion object {
        val SES_CALL_TIMEOUT: java.time.Duration = java.time.Duration.ofSeconds(20)
        val SES_ATTEMPT_TIMEOUT: java.time.Duration = java.time.Duration.ofSeconds(8)
    }
}
