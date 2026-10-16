package pt.adcca.service

import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import pt.adcca.model.SessionAttendance
import pt.adcca.model.enums.AttendanceStatus

class AttendanceRulesTest {

    private val ana = UUID.randomUUID()
    private val rui = UUID.randomUUID()

    private fun row(athlete: UUID, status: AttendanceStatus, event: UUID) =
        SessionAttendance(eventId = event, athleteId = athlete, status = status)

    @Test
    fun `load is effort times minutes, and absent without an effort score`() {
        assertEquals(540, AttendanceRules.load(6, 90))
        assertEquals(0, AttendanceRules.load(0, 90))
        assertNull(AttendanceRules.load(null, 90))
    }

    @Test
    fun `only present and late count as having trained`() {
        assertEquals(
            listOf(true, false, false, true, false),
            AttendanceStatus.entries.map { AttendanceRules.attended(it) },
        )
    }

    @Test
    fun `attendance is counted over the sessions that were recorded`() {
        val s1 = UUID.randomUUID()
        val s2 = UUID.randomUUID()
        val s3 = UUID.randomUUID()
        val rows = mapOf(
            s1 to listOf(row(ana, AttendanceStatus.PRESENT, s1), row(rui, AttendanceStatus.ABSENT, s1)),
            s2 to listOf(row(ana, AttendanceStatus.LATE, s2), row(rui, AttendanceStatus.INJURED, s2)),
            s3 to emptyList(), // not recorded: does not count against anyone
        )

        val summary = AttendanceRules.summary(rows, listOf(ana, rui))

        assertEquals(2 to 2, summary[ana])
        assertEquals(2 to 0, summary[rui])
    }

    @Test
    fun `an athlete missing from a recorded sheet is not counted for that session`() {
        val s1 = UUID.randomUUID()
        val s2 = UUID.randomUUID()
        val rows = mapOf(
            s1 to listOf(row(ana, AttendanceStatus.PRESENT, s1)),
            s2 to listOf(row(ana, AttendanceStatus.PRESENT, s2), row(rui, AttendanceStatus.PRESENT, s2)),
        )
        assertEquals(1 to 1, AttendanceRules.summary(rows, listOf(rui))[rui])
    }

    @Test
    fun `percent is rounded and null with no sessions`() {
        assertEquals(67, AttendanceRules.percent(3, 2))
        assertEquals(100, AttendanceRules.percent(4, 4))
        assertEquals(0, AttendanceRules.percent(4, 0))
        assertNull(AttendanceRules.percent(0, 0))
    }
}
