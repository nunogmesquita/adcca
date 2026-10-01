package pt.adcca.service

import com.google.api.client.googleapis.json.GoogleJsonResponseException
import com.google.api.services.calendar.Calendar
import com.google.api.services.calendar.model.AclRule
import com.google.api.services.calendar.model.AclRule.Scope
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.ObjectProvider
import org.springframework.stereotype.Service
import pt.adcca.config.GoogleCalendarProperties
import com.google.api.services.calendar.model.Calendar as CalendarModel

data class CalendarSharedEmail(val email: String, val role: String)

@Service
class GoogleCalendarService(
    private val properties: GoogleCalendarProperties,
    private val calendarClientProvider: ObjectProvider<Calendar>,
) {

    private val log = LoggerFactory.getLogger(GoogleCalendarService::class.java)

    private val enabled: Boolean
        get() = properties.enabled && calendarClientProvider.ifAvailable != null

    private fun client(): Calendar = calendarClientProvider.ifAvailable!!

    /**
     * Creates a new secondary calendar with the given summary.
     * Returns the calendar ID, or null if disabled/failed.
     */
    fun createCalendar(summary: String): String? {
        if (!enabled) return null
        return runSafely("createCalendar($summary)") {
            val calendar = CalendarModel()
            calendar.summary = summary
            calendar.timeZone = "Europe/Lisbon"
            val created = client().calendars().insert(calendar).execute()
            log.info("Created Google Calendar '{}' with ID {}", summary, created.id)
            created.id
        }
    }

    /**
     * Shares a calendar with the given email as reader.
     * Idempotent — ignores 409 (already shared).
     */
    fun shareWithReader(calendarId: String, email: String) {
        if (!enabled) return
        shareCalendar(calendarId, email, "reader")
    }

    /**
     * Shares a calendar with the given email as writer.
     * Idempotent — ignores 409 (already shared).
     */
    fun shareWithWriter(calendarId: String, email: String) {
        if (!enabled) return
        shareCalendar(calendarId, email, "writer")
    }

    /**
     * Revokes access for the given email from a calendar.
     * Idempotent — ignores 404 (not found).
     */
    fun revokeAccess(calendarId: String, email: String) {
        if (!enabled) return
        runSafely("revokeAccess($calendarId, $email)") {
            val acl = client().acl().list(calendarId).execute()
            val rule = acl.items?.find { it.scope?.value == email }
            if (rule != null) {
                client().acl().delete(calendarId, rule.id).execute()
                log.info("Revoked access for {} on calendar {}", email, calendarId)
            }
        }
    }

    /**
     * Lists all shared emails + roles for a calendar.
     */
    fun listSharedEmails(calendarId: String): List<CalendarSharedEmail> {
        if (!enabled) return emptyList()
        return runSafely("listSharedEmails($calendarId)") {
            val acl = client().acl().list(calendarId).execute()
            acl.items
                ?.filter { it.scope?.type == "user" }
                ?.map { CalendarSharedEmail(email = it.scope.value, role = it.role) }
                ?: emptyList()
        } ?: emptyList()
    }

    /**
     * Returns the embeddable URL for a calendar.
     */
    fun getCalendarUrl(calendarId: String): String {
        return "https://calendar.google.com/calendar/embed?src=$calendarId"
    }

    private fun shareCalendar(calendarId: String, email: String, role: String) {
        runSafely("shareCalendar($calendarId, $email, $role)") {
            val rule = AclRule().apply {
                this.role = role
                scope = Scope().apply {
                    type = "user"
                    value = email
                }
            }
            client().acl().insert(calendarId, rule).execute()
            log.info("Shared calendar {} with {} as {}", calendarId, email, role)
        }
    }

    /**
     * Runs a block safely — catches all exceptions (including Google 409/404) and logs them.
     * Never propagates errors to callers.
     */
    @Suppress("TooGenericExceptionCaught")
    private fun <T> runSafely(operation: String, block: () -> T): T? {
        return try {
            block()
        } catch (e: GoogleJsonResponseException) {
            when (e.statusCode) {
                HTTP_CONFLICT -> {
                    log.debug("Google Calendar {} — already exists (409), ignoring", operation)
                    null
                }
                HTTP_NOT_FOUND -> {
                    log.debug("Google Calendar {} — not found (404), ignoring", operation)
                    null
                }
                else -> {
                    log.error("Google Calendar {} failed: {} {}", operation, e.statusCode, e.message)
                    null
                }
            }
        } catch (e: Exception) {
            log.error("Google Calendar {} failed unexpectedly: {}", operation, e.message, e)
            null
        }
    }

    private companion object {
        const val HTTP_CONFLICT = 409
        const val HTTP_NOT_FOUND = 404
    }
}
