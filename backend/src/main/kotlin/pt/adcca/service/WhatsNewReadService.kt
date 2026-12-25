package pt.adcca.service

import java.util.UUID
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

/** The signed-in portals, each with its own list of "Novidades". */
enum class WhatsNewPortal { ADMIN, COACH, PARENT }

/**
 * Remembers how far each account has read the "Novidades" of each portal. The entries are part of the
 * site, numbered from 1 up; only the number of the last one read is kept here.
 */
@Service
class WhatsNewReadService(private val jdbc: JdbcTemplate) {

    @Transactional(readOnly = true)
    fun lastRead(account: String, portal: WhatsNewPortal): Int =
        jdbc.queryForList(
            "SELECT last_entry FROM whats_new_reads WHERE account = ? AND portal = ?",
            Int::class.java,
            account,
            portal.name,
        ).firstOrNull() ?: 0

    /** Never goes back: a tab left open since before a newer entry must not mark that one as unread. */
    @Transactional
    fun markRead(account: String, portal: WhatsNewPortal, lastEntry: Int) {
        jdbc.update(
            "INSERT INTO whats_new_reads (account, portal, last_entry) VALUES (?, ?, ?) " +
                "ON CONFLICT (account, portal) DO UPDATE " +
                "SET last_entry = EXCLUDED.last_entry, read_at = now() " +
                "WHERE whats_new_reads.last_entry < EXCLUDED.last_entry",
            account,
            portal.name,
            lastEntry,
        )
    }

    @Transactional
    fun forgetParent(parentId: UUID) {
        jdbc.update(
            "DELETE FROM whats_new_reads WHERE account = ? AND portal = ?",
            parentId.toString(),
            WhatsNewPortal.PARENT.name,
        )
    }
}
