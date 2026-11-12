package pt.adcca.config

import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Configuration

@Configuration
@EnableConfigurationProperties(AssociationProperties::class, LetterheadProperties::class)
class AssociationConfiguration
