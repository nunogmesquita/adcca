package pt.adcca.config

import org.hibernate.cfg.MappingSettings
import org.hibernate.type.format.jackson.Jackson3JsonFormatMapper
import org.springframework.boot.hibernate.autoconfigure.HibernatePropertiesCustomizer
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import tools.jackson.databind.json.JsonMapper
import tools.jackson.module.kotlin.KotlinFeature
import tools.jackson.module.kotlin.KotlinModule

/**
 * How the JSON columns are read and written. Rows stay for years, so this keeps the format of the
 * ones saved while Hibernate used Jackson 2: dates as `[2026,12,31]`, for one. The Kotlin module
 * gives a field that an old row lacks its default. Its check for nulls inside a list is off, since
 * it would keep a row with one from opening at all.
 */
@Configuration
class JsonColumnsConfiguration {

    @Bean
    fun jsonColumnsMapper() = HibernatePropertiesCustomizer { settings ->
        val mapper = JsonMapper.builderWithJackson2Defaults()
            .addModule(KotlinModule.Builder().disable(KotlinFeature.StrictNullChecks).build())
            .build()
        settings[MappingSettings.JSON_FORMAT_MAPPER] = Jackson3JsonFormatMapper(mapper)
    }
}
