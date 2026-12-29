package pt.adcca.config

import org.springframework.boot.test.context.TestConfiguration
import org.springframework.boot.webmvc.test.autoconfigure.MockMvcBuilderCustomizer
import org.springframework.context.annotation.Bean
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.oauth2.jwt.BadJwtException
import org.springframework.security.oauth2.jwt.JwtDecoder
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders
import org.springframework.test.web.servlet.setup.ConfigurableMockMvcBuilder
import org.springframework.test.web.servlet.setup.DefaultMockMvcBuilder

/**
 * Integration tests run the real (prod) security chain. Two pieces make that workable:
 *
 * - a [JwtDecoder] that rejects every bearer token, since tests have no Cognito issuer and
 *   authenticate through `jwt()` request post-processors instead of real tokens;
 * - a MockMvc default request carrying an ADMIN JWT, so existing controller tests keep exercising
 *   admin endpoints. Tests about other roles use [pt.adcca.IntegrationTestBase.mvc], which has no default.
 */
@TestConfiguration(proxyBeanMethods = false)
class TestSecurityConfiguration {

    @Bean
    fun jwtDecoder(): JwtDecoder = JwtDecoder { throw BadJwtException("Tests authenticate with jwt() post-processors") }

    @Bean
    fun adminByDefault(): MockMvcBuilderCustomizer = MockMvcBuilderCustomizer { builder ->
        // The auto-configured builder is a DefaultMockMvcBuilder; the cast only pins the generic
        // self-type so Kotlin can call defaultRequest on the star-projected parameter.
        @Suppress("UNCHECKED_CAST")
        (builder as ConfigurableMockMvcBuilder<DefaultMockMvcBuilder>).defaultRequest<DefaultMockMvcBuilder>(
            MockMvcRequestBuilders.get("/").with(jwt().authorities(SimpleGrantedAuthority("ROLE_ADMIN"))),
        )
    }
}
