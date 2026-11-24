package pt.adcca.service

import java.util.UUID
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages

/** What deleting some activities would also remove, so the admin sees it before confirming. */
data class DeletionImpact(
    val enrollments: Int,
    val teams: Int,
    val events: Int,
    val attendance: Int,
    val invoiceLines: Int,
) {
    /** Anything that is history: people enrolled, teams that trained or played, bills. */
    val hasHistory: Boolean get() = enrollments + teams + events + attendance + invoiceLines > 0
}

/**
 * Counts what an activity or a sport carries before it is deleted, and checks the name the admin
 * typed to confirm a delete that wipes history. Invoices are never deleted: their lines lose the
 * enrollment link and keep the athlete and season.
 */
@Service
class ActivityDeletionImpactService(private val jdbc: NamedParameterJdbcTemplate) {

    @Transactional(readOnly = true)
    fun of(activityIds: Collection<UUID>): DeletionImpact {
        if (activityIds.isEmpty()) return DeletionImpact(0, 0, 0, 0, 0)
        val params = mapOf("ids" to activityIds)
        fun count(sql: String) = jdbc.queryForObject(sql, params, Int::class.java) ?: 0
        return DeletionImpact(
            enrollments = count("SELECT count(*) FROM enrollments WHERE activity_id IN (:ids)"),
            teams = count("SELECT count(*) FROM teams WHERE activity_id IN (:ids)"),
            events = count(
                "SELECT count(*) FROM team_events e JOIN teams t ON t.id = e.team_id WHERE t.activity_id IN (:ids)",
            ),
            attendance = count(
                """
                SELECT count(*) FROM session_attendance a
                JOIN team_events e ON e.id = a.event_id JOIN teams t ON t.id = e.team_id
                WHERE t.activity_id IN (:ids)
                """,
            ),
            invoiceLines = count(
                """
                SELECT count(*) FROM invoice_line_items li JOIN enrollments en ON en.id = li.enrollment_id
                WHERE en.activity_id IN (:ids)
                """,
            ),
        )
    }

    /** What deleting every activity of [sport], across all seasons, would remove. */
    @Transactional(readOnly = true)
    fun ofSport(sport: String): DeletionImpact =
        of(jdbc.queryForList(ACTIVITIES_OF_SPORT, mapOf("sport" to sport), UUID::class.java).filterNotNull())

    /** Refuses unless [typed] is [expected], ignoring case, accents, dashes and extra spaces. */
    fun requireConfirmation(typed: String?, expected: String) {
        if (typed == null || normalize(typed) != normalize(expected)) {
            throw BadRequestException(Messages.DELETE_CONFIRMATION_MISMATCH.format(expected))
        }
    }

    private fun normalize(text: String) = ChildIdentity.normalize(text.replace(DASHES, " "))

    companion object {
        private val DASHES = Regex("[—–-]")
        private const val ACTIVITIES_OF_SPORT = "SELECT id FROM activities WHERE sport = :sport"

        /** The name an admin types to confirm deleting [activity] with its history. */
        fun confirmationName(activity: pt.adcca.model.Activity): String = "${activity.sport} ${activity.level}"
    }
}
