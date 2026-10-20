package pt.adcca.config

import org.springframework.boot.context.properties.ConfigurationProperties

/** The association's details, printed on receipts, payment notes and the email footer. */
@ConfigurationProperties(prefix = "app.association")
data class AssociationProperties(
    val address: String,
    val nif: String,
    val email: String,
    val phone: String,
    val website: String,
)
