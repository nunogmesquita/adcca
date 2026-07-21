package pt.adcca.config

import org.springframework.beans.factory.annotation.Value
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.context.annotation.Profile
import software.amazon.awssdk.regions.Region
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient

@Configuration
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
        // In non-prod environments, provide a client that won't be called
        // (CognitoService gracefully handles failures)
        return CognitoIdentityProviderClient.builder()
            .region(Region.EU_WEST_1)
            .build()
    }
}
