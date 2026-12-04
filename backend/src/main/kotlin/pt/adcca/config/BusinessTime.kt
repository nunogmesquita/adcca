package pt.adcca.config

import java.time.LocalDate
import java.time.ZoneId

/**
 * The association's local time zone. Billing months, birthdays, schedules and receipts are all
 * Lisbon-local. The container's JVM runs in this zone (see Dockerfile) and every @Scheduled cron
 * names it explicitly, so jobs fire at Lisbon hours whatever the host's zone is.
 */
object BusinessTime {
    const val ZONE = "Europe/Lisbon"
    val ZONE_ID: ZoneId = ZoneId.of(ZONE)

    /** Today in Lisbon, whatever zone the JVM runs in. */
    fun today(): LocalDate = LocalDate.now(ZONE_ID)
}
