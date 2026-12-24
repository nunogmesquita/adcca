package pt.adcca.config

import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.context.annotation.Profile
import org.springframework.core.convert.converter.Converter
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpMethod
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.security.config.annotation.web.configurers.AuthorizeHttpRequestsConfigurer
import org.springframework.security.config.http.SessionCreationPolicy
import org.springframework.security.core.GrantedAuthority
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter
import org.springframework.security.web.SecurityFilterChain
import org.springframework.security.web.access.ExceptionTranslationFilter
import org.springframework.security.web.util.matcher.AnyRequestMatcher
import org.springframework.web.cors.CorsConfiguration
import org.springframework.web.cors.CorsConfigurationSource
import org.springframework.web.cors.UrlBasedCorsConfigurationSource
import pt.adcca.service.CoachScopeService
import pt.adcca.service.ParentVerificationTokenService
import pt.adcca.service.UploadGrantService

private typealias AuthorizationRegistry =
    AuthorizeHttpRequestsConfigurer<HttpSecurity>.AuthorizationManagerRequestMatcherRegistry

/**
 * One secured filter chain for every profile except `local`.
 *
 * Tests run against the same chain and method security as prod, so a missing role check fails
 * the build instead of shipping. Only the `local` profile (a developer's machine, no Cognito) gets
 * the permissive chain.
 */
@Configuration
@EnableMethodSecurity
@EnableConfigurationProperties(CorsProperties::class)
class SecurityConfiguration(
    private val authEntryPoint: AuthEntryPoint,
    private val flowIdFilter: FlowIdFilter,
    private val corsProperties: CorsProperties,
) {

    @Bean
    @Profile("!local")
    fun securedFilterChain(http: HttpSecurity): SecurityFilterChain {
        http
            .cors { it.configurationSource(corsConfigurationSource()) }
            .csrf { it.disable() }
            .sessionManagement { it.sessionCreationPolicy(SessionCreationPolicy.STATELESS) }
            .headers { headers ->
                // Cloudflare ends TLS, so requests reach the app over plain HTTP and Spring would skip
                // HSTS. Browsers only ever see https://api.adcca.pt, so send it on every response.
                headers.httpStrictTransportSecurity {
                    it.requestMatcher(AnyRequestMatcher.INSTANCE).maxAgeInSeconds(HSTS_MAX_AGE_SECONDS)
                }
            }
            .exceptionHandling {
                it.authenticationEntryPoint(authEntryPoint)
                    .accessDeniedHandler(authEntryPoint)
            }
            .addFilterBefore(flowIdFilter, ExceptionTranslationFilter::class.java)
            .authorizeHttpRequests { auth ->
                permitPublicRoutes(auth)
                restrictAdminRoutes(auth)
                // The coach's own profile; the controller resolves which coach from the token.
                auth.requestMatchers("/api/v1/coach", "/api/v1/coach/**").hasAnyRole(ADMIN, COACH)
                auth
                    .requestMatchers("/api/v1/**").authenticated()
                    // The generated spec, when springdoc.api-docs.enabled is set (off in prod).
                    .requestMatchers("/v3/api-docs", "/v3/api-docs/**").hasRole(ADMIN)
                    .anyRequest().denyAll()
            }
            .oauth2ResourceServer { oauth2 ->
                oauth2.jwt { jwt ->
                    jwt.jwtAuthenticationConverter(jwtAuthenticationConverter())
                }
                oauth2.authenticationEntryPoint(authEntryPoint)
            }
        return http.build()
    }

    /** Unauthenticated routes: health, the public site, and parent flows gated in the controller. */
    private fun permitPublicRoutes(auth: AuthorizationRegistry) {
        auth
            .requestMatchers(
                "/actuator/health",
                "/actuator/health/readiness",
                "/actuator/health/liveness",
            ).permitAll()
            .requestMatchers("/error").permitAll()
            .requestMatchers(HttpMethod.OPTIONS).permitAll()
            .requestMatchers(HttpMethod.GET, "/api/v1/activities/**").permitAll()
            .requestMatchers(HttpMethod.GET, "/api/v1/activities").permitAll()
            .requestMatchers(HttpMethod.GET, "/api/v1/news").permitAll()
            .requestMatchers(HttpMethod.GET, "/api/v1/news/**").permitAll()
            .requestMatchers(HttpMethod.GET, "/api/v1/seasons/active").permitAll()
            .requestMatchers(HttpMethod.GET, "/api/v1/agenda").permitAll()
            .requestMatchers(HttpMethod.GET, "/api/v1/schedules-content").permitAll()
            .requestMatchers(HttpMethod.POST, "/api/v1/enrollments").permitAll()
            // Parent self-service gated by email-OTP verification token at the controller
            // layer (header X-Parent-Verification + server-side ownership check), not by
            // Spring Security. These are permitAll so the controller guard is the gate.
            .requestMatchers(HttpMethod.POST, "/api/v1/enrollments/verify/request").permitAll()
            .requestMatchers(HttpMethod.POST, "/api/v1/enrollments/verify/confirm").permitAll()
            .requestMatchers(HttpMethod.GET, "/api/v1/enrollments/my-athletes").permitAll()
            .requestMatchers(HttpMethod.POST, "/api/v1/enrollments/renew").permitAll()
            .requestMatchers(HttpMethod.POST, "/api/v1/enrollments/add-activity").permitAll()
            .requestMatchers(HttpMethod.POST, "/api/v1/enrollments/parent-cancel").permitAll()
            .requestMatchers(HttpMethod.POST, "/api/v1/enrollments/athletes/match").permitAll()
            .requestMatchers(HttpMethod.POST, "/api/v1/enrollments/athletes/*/change-preview").permitAll()
            .requestMatchers(HttpMethod.GET, "/api/v1/enrollments/athletes/*/renewal").permitAll()
            .requestMatchers(HttpMethod.GET, "/api/v1/enrollments/athletes/*/active-sports").permitAll()
            // The parent portal: every call carries the same verification token, resolved to the
            // parent by ParentPortalAuth, and every query is scoped to that parent.
            .requestMatchers("/api/v1/parent", "/api/v1/parent/**").permitAll()
            .requestMatchers(HttpMethod.POST, "/api/v1/documents/public-upload-url").permitAll()
            .requestMatchers(HttpMethod.POST, "/api/v1/documents/*/confirm").permitAll()
            .requestMatchers(HttpMethod.DELETE, "/api/v1/documents/*").permitAll()
            .requestMatchers(HttpMethod.GET, "/api/v1/documents/*/public-download-url").permitAll()
            .requestMatchers(HttpMethod.GET, "/api/v1/webhooks/**").permitAll()
            // ifthenpay's result of an MB WAY request, signed; checked in MbwayPaymentService.
            .requestMatchers(HttpMethod.POST, "/api/v1/webhooks/ifthenpay/mbway/*").permitAll()
            // The payment page and the Loja: the unguessable token in the address is the gate.
            .requestMatchers(HttpMethod.GET, "/api/v1/pay/*").permitAll()
            .requestMatchers(HttpMethod.POST, "/api/v1/pay/*/mbway", "/api/v1/pay/*/multibanco").permitAll()
            .requestMatchers(HttpMethod.GET, "/api/v1/shop/articles", "/api/v1/shop/articles/*").permitAll()
            .requestMatchers(HttpMethod.POST, "/api/v1/shop/orders").permitAll()
            .requestMatchers(HttpMethod.GET, "/api/v1/shop/orders/*").permitAll()
            .requestMatchers(HttpMethod.GET, "/api/v1/ferias-desportivas/**").permitAll()
            // Only the public enrollment endpoint is open; admin routes live under /admin/**.
            .requestMatchers(HttpMethod.POST, "/api/v1/ferias-desportivas/enrollments").permitAll()
            .requestMatchers(HttpMethod.GET, "/api/v1/colonias/**").permitAll()
            .requestMatchers(HttpMethod.POST, "/api/v1/colonias/enrollments").permitAll()
            .requestMatchers(HttpMethod.GET, "/api/v1/equipment/**").permitAll()
            // Public equipment order submission gated by email-OTP at the controller layer
            // (X-Parent-Verification header + ownership check), like the enrollment routes above.
            .requestMatchers(HttpMethod.POST, "/api/v1/equipment/orders").permitAll()
            .requestMatchers(HttpMethod.POST, "/api/v1/contact").permitAll()
            // Crash reports from the SPA, including from visitors who are not signed in.
            .requestMatchers(HttpMethod.POST, "/api/v1/client-errors").permitAll()
            // Content-Security-Policy violation reports, sent by the browser itself.
            .requestMatchers(HttpMethod.POST, "/api/v1/csp-reports").permitAll()
    }

    /**
     * Coaches reach only what the coach panel needs: their own teams, plus read-only
     * views whose controllers scope results to the coach. Everything else under /admin is
     * ADMIN-only here, so a controller method that forgets @PreAuthorize is still closed to coaches.
     */
    private fun restrictAdminRoutes(auth: AuthorizationRegistry) {
        COACH_READABLE_PATHS.forEach { path ->
            auth.requestMatchers(HttpMethod.GET, path).hasAnyRole(ADMIN, COACH)
        }
        auth
            .requestMatchers("/api/v1/admin/coaches/my-teams", "/api/v1/admin/coaches/my-teams/**")
            .hasAnyRole(ADMIN, COACH)
            .requestMatchers("/api/v1/admin/**").hasRole(ADMIN)
    }

    /**
     * Local development only: no Cognito, every request allowed. The anonymous user carries
     * ROLE_ADMIN so method-level role checks pass on a developer's machine.
     */
    @Bean
    @Profile("local")
    fun localSecurityFilterChain(http: HttpSecurity): SecurityFilterChain {
        http
            .cors { it.configurationSource(corsConfigurationSource()) }
            .csrf { it.disable() }
            .sessionManagement { it.sessionCreationPolicy(SessionCreationPolicy.STATELESS) }
            .addFilterBefore(flowIdFilter, ExceptionTranslationFilter::class.java)
            .anonymous { it.authorities("ROLE_ADMIN") }
            .authorizeHttpRequests { auth ->
                auth
                    .requestMatchers("/actuator/health", "/actuator/health/**", "/error").permitAll()
                    .requestMatchers("/api/v1/**", "/v3/api-docs", "/v3/api-docs/**").permitAll()
                    .anyRequest().denyAll()
            }
        return http.build()
    }

    @Bean
    fun jwtAuthenticationConverter(): JwtAuthenticationConverter {
        val converter = JwtAuthenticationConverter()
        converter.setJwtGrantedAuthoritiesConverter(CognitoGroupsConverter())
        return converter
    }

    @Bean
    fun corsConfigurationSource(): CorsConfigurationSource {
        val configuration = CorsConfiguration()
        configuration.allowedOrigins = corsProperties.allowedOrigins
        configuration.allowedMethods = listOf("GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS")
        // Explicit header allow-list (not "*") since credentials are allowed. The parent
        // verification header must be listed, or the browser blocks every OTP-gated call at preflight.
        configuration.allowedHeaders = listOf(
            "Authorization",
            "Content-Type",
            "Accept",
            "Origin",
            "X-Requested-With",
            ParentVerificationTokenService.HEADER,
            UploadGrantService.HEADER,
            CoachScopeService.PANEL_HEADER,
            pt.adcca.controller.EnrollmentController.IDEMPOTENCY_HEADER,
        )
        // Content-Disposition carries a PDF's file name; the portal downloads PDFs through fetch.
        configuration.exposedHeaders = listOf(FlowIdFilter.FLOW_ID_HEADER, HttpHeaders.CONTENT_DISPOSITION)
        configuration.allowCredentials = true
        val source = UrlBasedCorsConfigurationSource()
        source.registerCorsConfiguration("/**", configuration)
        return source
    }

    private companion object {
        const val ADMIN = "ADMIN"
        const val COACH = "COACH"
        const val HSTS_MAX_AGE_SECONDS = 31_536_000L // one year, as the site's CloudFront policy
        private const val UUID = "[0-9a-fA-F-]{36}"

        /** Read-only admin routes the coach panel uses; their controllers scope results to the coach. */
        val COACH_READABLE_PATHS = listOf(
            "/api/v1/admin/seasons",
            "/api/v1/admin/athletes",
            "/api/v1/admin/athletes/{id:$UUID}",
            "/api/v1/admin/athletes/{id:$UUID}/teams",
            "/api/v1/admin/parents",
            "/api/v1/admin/parents/{id:$UUID}",
            "/api/v1/admin/activities",
            "/api/v1/admin/activities/{id:$UUID}",
            "/api/v1/admin/activities/{id:$UUID}/athletes",
            "/api/v1/admin/teams",
            "/api/v1/admin/teams/{id:$UUID}",
        )
    }
}

/**
 * Extracts Cognito groups from the JWT "cognito:groups" claim
 * and maps them to Spring Security authorities (ROLE_ADMIN, ROLE_COACH).
 */
class CognitoGroupsConverter : Converter<Jwt, Collection<GrantedAuthority>> {
    override fun convert(jwt: Jwt): Collection<GrantedAuthority> {
        val groups = jwt.getClaimAsStringList("cognito:groups") ?: emptyList()
        return groups.map { SimpleGrantedAuthority("ROLE_$it") }
    }
}
