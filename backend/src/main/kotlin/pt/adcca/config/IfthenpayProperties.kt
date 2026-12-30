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
 * The e2e suite's fake answers for the ifthenpay API:
 * 1. Start it: `node e2e/fake-ifthenpay.mjs` (port 8089)
 * 2. In application-local.yaml set enabled: true, and api-base-url and payments-list-base-url to
 *    http://localhost:8089
 * 3. Send an invoice: it gets a fake Multibanco reference and MB WAY link
 * 4. Pay it as ifthenpay would, with the order id and amount from the ifthenpay_transactions table:
 *    GET /api/v1/webhooks/ifthenpay?key=test-apk&orderId=X&amount=45.00&requestId=Y&payment_method=MB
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

    /** Base URL for the ifthenpay API. */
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
