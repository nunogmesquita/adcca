package pt.adcca.config

import org.springframework.boot.context.properties.ConfigurationProperties

/**
 * ifthenpay payment gateway configuration.
 *
 * ## Production
 * Disabled by default. Before enabling, the keys must be injected from a secret store;
 * [ProdSecretsGuard] refuses to start the prod profile with `enabled = true` and a
 * [PLACEHOLDER_KEY] left in place.
 *
 * ## Local Testing
 * Use WireMock to simulate the ifthenpay API locally:
 * 1. Start WireMock: docker run -p 8089:8080 wiremock/wiremock
 * 2. Load stubs from backend/src/test/resources/wiremock/
 * 3. Set api-base-url: http://localhost:8089 and enabled: true
 * 4. Send an invoice → WireMock returns a fake Multibanco reference and MB WAY link
 * 5. Simulate webhook by calling GET /api/v1/webhooks/ifthenpay?val=X&oid=Y&tid=Z&apk=test-apk
 *
 * ## Keys
 * Multibanco references use [mbKey] directly. MB WAY goes through Pay By Link: the dynamic
 * [gatewayKey] creates the link and [mbwayKey] is the account it is restricted to. Our own payment
 * page asks the phone directly with [mbwayKey], which also signs the result ifthenpay sends back.
 */
@ConfigurationProperties(prefix = "app.ifthenpay")
data class IfthenpayProperties(
    /** Multibanco key (dynamic references). */
    val mbKey: String = PLACEHOLDER_KEY,

    /** MB WAY key, the account the Pay By Link is restricted to. */
    val mbwayKey: String = PLACEHOLDER_KEY,

    /** Backoffice key, used to list payments for reconciliation. */
    val backofficeKey: String = PLACEHOLDER_KEY,

    /** Gateway key for Pay By Link / PinPay. */
    val gatewayKey: String = PLACEHOLDER_KEY,

    /** Anti-phishing key for webhook validation. */
    val antiPhishingKey: String = PLACEHOLDER_KEY,

    /** URL where user is redirected after successful payment */
    val successUrl: String = "http://localhost:5173/pagamento/sucesso",

    /** URL where user is redirected on payment error */
    val errorUrl: String = "http://localhost:5173/pagamento/erro",

    /** URL where user is redirected on cancel */
    val cancelUrl: String = "http://localhost:5173/pagamento/cancelado",

    /**
     * Public address of this API, where ifthenpay sends the signed result of an MB WAY request. Blank
     * leaves it out: the status checks then find the result on their own.
     */
    val notificationBaseUrl: String = "",

    /** Public address of our site, whose /pagar page takes the payments. */
    val siteBaseUrl: String = "http://localhost:5173",

    /** Base URL for the ifthenpay API. Use http://localhost:8089 for WireMock local testing */
    val apiBaseUrl: String = "https://api.ifthenpay.com",

    /** Base URL of the List of Payments service, which lives on a different host than the API. */
    val paymentsListBaseUrl: String = "https://ifthenpay.com",

    /** How many days back the daily reconciliation looks for payments we may have missed. */
    val reconciliationLookbackDays: Long = 7,

    /** Whether ifthenpay integration is enabled */
    val enabled: Boolean = false,
) {
    companion object {
        const val PLACEHOLDER_KEY = "CHANGE_ME"
    }
}
