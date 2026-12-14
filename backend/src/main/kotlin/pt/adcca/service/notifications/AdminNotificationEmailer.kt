package pt.adcca.service.notifications

import net.javacrumbs.shedlock.spring.annotation.SchedulerLock
import org.slf4j.LoggerFactory
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import pt.adcca.model.AdminNotificationKind
import pt.adcca.service.EmailService

/**
 * Emails the club's notification address when a new item appears in a kind the admin chose to
 * be emailed about. Every 15 minutes it compares what is pending with what was already emailed:
 * one email lists all the new items, and items that left the bell are forgotten, so one that
 * comes back is emailed again. Turning email on for a kind only covers items from then on.
 */
@Component
class AdminNotificationEmailer(
    private val notifications: AdminNotificationService,
    private val preferences: AdminNotificationPreferenceService,
    private val emailService: EmailService,
    private val jdbc: JdbcTemplate,
) {

    private val log = LoggerFactory.getLogger(AdminNotificationEmailer::class.java)

    @Scheduled(fixedDelayString = "PT15M", initialDelayString = "PT2M")
    @SchedulerLock(name = "adminNotificationEmail", lockAtLeastFor = "1m", lockAtMostFor = "14m")
    fun run() = emailNew()

    /** Emails what is new since the last run; [run] is the locked, scheduled entry point. */
    fun emailNew() {
        val kinds = preferences.emailed()
        forgetAllBut(kinds)
        val pending = notifications.pendingLines(kinds)
        val fresh = pending.mapValues { (kind, lines) ->
            val known = emailedKeys(kind)
            // Items that left the bell are forgotten: if they come back they are new again.
            (known - lines.map { it.key }.toSet()).forEach { forget(kind, it) }
            lines.filter { it.key !in known }
        }.filterValues { it.isNotEmpty() }
        if (fresh.isEmpty()) return

        if (emailService.sendAdminNotifications(fresh)) {
            fresh.forEach { (kind, lines) -> lines.forEach { remember(kind, it.key) } }
            log.info("Admin notification email sent: {} new items", fresh.values.sumOf { it.size })
        }
    }

    /**
     * After the admin changed the choices: a kind just turned on starts from what is pending now,
     * so its old items are not emailed all at once.
     */
    fun choicesChanged(before: Set<AdminNotificationKind>, after: Set<AdminNotificationKind>) {
        forgetAllBut(after)
        notifications.pendingLines(after - before).forEach { (kind, lines) ->
            lines.forEach { remember(kind, it.key) }
        }
    }

    private fun emailedKeys(kind: AdminNotificationKind): Set<String> =
        jdbc.queryForList(
            "SELECT item_key FROM admin_notification_emailed WHERE kind = ?",
            String::class.java,
            kind.name,
        )
            .filterNotNull()
            .toSet()

    private fun remember(kind: AdminNotificationKind, key: String) {
        jdbc.update(
            "INSERT INTO admin_notification_emailed (kind, item_key) VALUES (?, ?) ON CONFLICT DO NOTHING",
            kind.name,
            key.take(MAX_KEY),
        )
    }

    private fun forget(kind: AdminNotificationKind, key: String) {
        jdbc.update("DELETE FROM admin_notification_emailed WHERE kind = ? AND item_key = ?", kind.name, key)
    }

    /** Kinds no longer emailed keep no memory, so turning them back on starts afresh. */
    private fun forgetAllBut(kinds: Set<AdminNotificationKind>) {
        // Kind names are enum constants, so the array literal needs no escaping; "{}" forgets all.
        jdbc.update(
            "DELETE FROM admin_notification_emailed WHERE kind <> ALL (?::text[])",
            kinds.joinToString(",", "{", "}") { it.name },
        )
    }

    private companion object {
        const val MAX_KEY = 200
    }
}
