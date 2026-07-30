package pt.adcca.config

import org.springframework.boot.context.properties.ConfigurationProperties

/**
 * ifthenpay payment gateway configuration.
 *
 * ## Production
 * TODO: Store sensitive keys (gatewayKey, antiPhishingKey, backofficeKey) in AWS Secrets Manager.
 *       Inject via environment variables in ECS/Lambda:
 *       - IFTHENPAY_GATEWAY_KEY
 *       - IFTHENPAY_ANTI_PHISHING_KEY
 *       - IFTHENPAY_BACKOFFICE_KEY
 *       Reference in application-prod.yaml as: ${IFTHENPAY_GATEWAY_KEY}
 *
 * ## Local Testing
 * Use WireMock to simulate the ifthenpay API locally:
 * 1. Start WireMock: docker run -p 8089:8080 wiremock/wiremock
 * 2. Load stubs from backend/src/test/resources/wiremock/
 * 3. Set api-base-url: http://localhost:8089 and enabled: true
 * 4. Trigger payment flow → WireMock returns fake payment URLs
 * 5. Simulate webhook by calling GET /api/v1/webhooks/ifthenpay?val=X&oid=Y&tid=Z&apk=test-apk
 */
@ConfigurationProperties(prefix = "app.ifthenpay")
data class IfthenpayProperties(
    /** Gateway key for Pay By Link / PinPay. TODO: move to AWS Secrets Manager for prod */
    val gatewayKey: String = "CHANGE_ME",

    /** Anti-phishing key for webhook validation. TODO: move to AWS Secrets Manager for prod */
    val antiPhishingKey: String = "CHANGE_ME",

    /** Backoffice key for payment queries. TODO: move to AWS Secrets Manager for prod */
    val backofficeKey: String = "CHANGE_ME",

    /** URL where user is redirected after successful payment */
    val successUrl: String = "http://localhost:5173/pagamento/sucesso",

    /** URL where user is redirected on payment error */
    val errorUrl: String = "http://localhost:5173/pagamento/erro",

    /** URL where user is redirected on cancel */
    val cancelUrl: String = "http://localhost:5173/pagamento/cancelado",

    /** Base URL for the ifthenpay API. Use http://localhost:8089 for WireMock local testing */
    val apiBaseUrl: String = "https://api.ifthenpay.com",

    /** Whether ifthenpay integration is enabled */
    val enabled: Boolean = false,
)
