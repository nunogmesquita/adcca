package pt.adcca.service

import java.time.LocalDate
import java.time.format.DateTimeFormatter

/**
 * Shared billing utilities used across edition/enrollment services.
 */
object BillingUtils {

    private val BILLING_MONTH_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM")

    /**
     * Calculates the billing month string (yyyy-MM) from a given date.
     */
    fun calculateBillingMonth(date: LocalDate): String =
        date.format(BILLING_MONTH_FORMAT)
}
