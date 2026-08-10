package pt.adcca.service

import com.google.api.client.googleapis.json.GoogleJsonError
import com.google.api.client.googleapis.json.GoogleJsonResponseException
import com.google.api.client.http.HttpHeaders
import com.google.api.client.http.HttpResponseException
import com.google.api.services.calendar.Calendar
import com.google.api.services.calendar.Calendar.Acl
import com.google.api.services.calendar.Calendar.Calendars
import com.google.api.services.calendar.model.AclRule
import com.google.api.services.calendar.model.AclRule.Scope
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import org.springframework.beans.factory.ObjectProvider
import pt.adcca.config.GoogleCalendarProperties

class GoogleCalendarServiceTest {

    private lateinit var calendarClient: Calendar
    private lateinit var calendarClientProvider: ObjectProvider<Calendar>
    private lateinit var service: GoogleCalendarService

    private val enabledProps = GoogleCalendarProperties(enabled = true, credentialsParameterName = "test")
    private val disabledProps = GoogleCalendarProperties(enabled = false)

    @BeforeEach
    fun setup() {
        calendarClient = mock()
        calendarClientProvider = mock()
        whenever(calendarClientProvider.ifAvailable).thenReturn(calendarClient)
        service = GoogleCalendarService(enabledProps, calendarClientProvider)
    }

    // --- Disabled tests ---

    @Test
    fun `createCalendar returns null when disabled`() {
        val disabledService = GoogleCalendarService(disabledProps, calendarClientProvider)
        assertNull(disabledService.createCalendar("Test"))
    }

    @Test
    fun `shareWithReader is no-op when disabled`() {
        val disabledService = GoogleCalendarService(disabledProps, calendarClientProvider)
        disabledService.shareWithReader("cal-id", "user@example.com")
        verify(calendarClient, never()).acl()
    }

    @Test
    fun `revokeAccess is no-op when disabled`() {
        val disabledService = GoogleCalendarService(disabledProps, calendarClientProvider)
        disabledService.revokeAccess("cal-id", "user@example.com")
        verify(calendarClient, never()).acl()
    }

    @Test
    fun `listSharedEmails returns empty when disabled`() {
        val disabledService = GoogleCalendarService(disabledProps, calendarClientProvider)
        assertEquals(emptyList<CalendarSharedEmail>(), disabledService.listSharedEmails("cal-id"))
    }

    // --- createCalendar ---

    @Test
    fun `createCalendar returns calendar ID on success`() {
        val calendars: Calendars = mock()
        val insert: Calendars.Insert = mock()
        val created = com.google.api.services.calendar.model.Calendar().apply { id = "new-cal-id" }

        whenever(calendarClient.calendars()).thenReturn(calendars)
        whenever(calendars.insert(any())).thenReturn(insert)
        whenever(insert.execute()).thenReturn(created)

        val result = service.createCalendar("Futsal Sub10 2025/26")
        assertEquals("new-cal-id", result)
    }

    @Test
    fun `createCalendar returns null on exception`() {
        val calendars: Calendars = mock()
        val insert: Calendars.Insert = mock()

        whenever(calendarClient.calendars()).thenReturn(calendars)
        whenever(calendars.insert(any())).thenReturn(insert)
        whenever(insert.execute()).thenThrow(RuntimeException("API down"))

        val result = service.createCalendar("Test")
        assertNull(result)
    }

    // --- shareWithReader ---

    @Test
    fun `shareWithReader calls ACL insert with reader role`() {
        val acl: Acl = mock()
        val insert: Acl.Insert = mock()

        whenever(calendarClient.acl()).thenReturn(acl)
        whenever(acl.insert(any(), any())).thenReturn(insert)
        whenever(insert.execute()).thenReturn(AclRule())

        service.shareWithReader("cal-123", "parent@example.com")

        verify(acl).insert(any(), any())
    }

    @Test
    fun `shareWithReader ignores 409 conflict`() {
        val acl: Acl = mock()
        val insert: Acl.Insert = mock()

        whenever(calendarClient.acl()).thenReturn(acl)
        whenever(acl.insert(any(), any())).thenReturn(insert)
        whenever(insert.execute()).thenThrow(googleJsonException(409))

        // Should not throw
        service.shareWithReader("cal-123", "parent@example.com")
    }

    // --- revokeAccess ---

    @Test
    fun `revokeAccess deletes existing ACL rule`() {
        val acl: Acl = mock()
        val list: Acl.List = mock()

        val aclList = com.google.api.services.calendar.model.Acl()
        aclList.items = listOf(
            AclRule().apply {
                id = "rule-1"
                scope = Scope().apply { type = "user"; value = "user@example.com" }
                role = "reader"
            },
        )

        whenever(calendarClient.acl()).thenReturn(acl)
        whenever(acl.list("cal-123")).thenReturn(list)
        whenever(list.execute()).thenReturn(aclList)
        whenever(acl.delete("cal-123", "rule-1")).thenReturn(mock())

        service.revokeAccess("cal-123", "user@example.com")
        verify(acl).delete("cal-123", "rule-1")
    }

    @Test
    fun `revokeAccess does nothing when email not found`() {
        val acl: Acl = mock()
        val list: Acl.List = mock()

        val aclList = com.google.api.services.calendar.model.Acl()
        aclList.items = emptyList()

        whenever(calendarClient.acl()).thenReturn(acl)
        whenever(acl.list("cal-123")).thenReturn(list)
        whenever(list.execute()).thenReturn(aclList)

        service.revokeAccess("cal-123", "nonexistent@example.com")
        verify(acl, never()).delete(any(), any())
    }

    // --- listSharedEmails ---

    @Test
    fun `listSharedEmails returns user-scoped entries`() {
        val acl: Acl = mock()
        val list: Acl.List = mock()

        val aclList = com.google.api.services.calendar.model.Acl()
        aclList.items = listOf(
            AclRule().apply {
                scope = Scope().apply { type = "user"; value = "a@example.com" }
                role = "reader"
            },
            AclRule().apply {
                scope = Scope().apply { type = "domain"; value = "example.com" }
                role = "reader"
            },
            AclRule().apply {
                scope = Scope().apply { type = "user"; value = "b@example.com" }
                role = "writer"
            },
        )

        whenever(calendarClient.acl()).thenReturn(acl)
        whenever(acl.list("cal-123")).thenReturn(list)
        whenever(list.execute()).thenReturn(aclList)

        val result = service.listSharedEmails("cal-123")
        assertEquals(2, result.size)
        assertTrue(result.contains(CalendarSharedEmail("a@example.com", "reader")))
        assertTrue(result.contains(CalendarSharedEmail("b@example.com", "writer")))
    }

    @Test
    fun `listSharedEmails returns empty on exception`() {
        val acl: Acl = mock()
        val list: Acl.List = mock()

        whenever(calendarClient.acl()).thenReturn(acl)
        whenever(acl.list("cal-123")).thenReturn(list)
        whenever(list.execute()).thenThrow(RuntimeException("timeout"))

        val result = service.listSharedEmails("cal-123")
        assertTrue(result.isEmpty())
    }

    // --- getCalendarUrl ---

    @Test
    fun `getCalendarUrl returns embed URL`() {
        val url = service.getCalendarUrl("cal-id@group.calendar.google.com")
        assertEquals(
            "https://calendar.google.com/calendar/embed?src=cal-id@group.calendar.google.com",
            url,
        )
    }

    // --- Helper ---

    private fun googleJsonException(statusCode: Int): GoogleJsonResponseException {
        val error = GoogleJsonError()
        error.code = statusCode
        error.message = "Conflict"
        val builder = HttpResponseException.Builder(statusCode, "Conflict", HttpHeaders())
        return GoogleJsonResponseException(builder, error)
    }
}
