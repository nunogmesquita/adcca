package pt.adcca.service

import java.time.Instant
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import pt.adcca.model.GameEvent
import pt.adcca.model.enums.GameEventType

class GameMinutesTest {

    private val game = UUID.randomUUID()
    private val ana = UUID.randomUUID()
    private val rui = UUID.randomUUID()
    private var seq = 0L

    private fun event(
        type: GameEventType,
        half: Int,
        second: Int,
        athlete: UUID? = null,
        athleteIn: UUID? = null,
        team: String? = "US",
    ) = GameEvent(
        id = UUID.randomUUID(),
        eventId = game,
        half = half,
        second = second,
        seq = seq++,
        team = team,
        type = type,
        athleteId = athlete,
        athleteInId = athleteIn,
        recordedAt = Instant.EPOCH,
    )

    private val halfEnds = listOf(
        event(GameEventType.END_HALF, 1, 1500),
        event(GameEventType.END_HALF, 2, 1500),
    )

    private fun seconds(vararg events: GameEvent) = GameMinutes.secondsPerAthlete(events.toList() + halfEnds, 25)

    @Test
    fun `a starter who stays on plays both halves`() {
        assertEquals(mapOf(ana to 3000), seconds(event(GameEventType.STARTER, 1, 0, ana)))
    }

    @Test
    fun `a substitution ends one stint and starts another`() {
        val result = seconds(
            event(GameEventType.STARTER, 1, 0, ana),
            event(GameEventType.SUBSTITUTION, 1, 600, ana, rui),
        )
        assertEquals(600, result[ana])
        assertEquals(2400, result[rui])
    }

    @Test
    fun `a red card ends the stint, and only ours count`() {
        val result = seconds(
            event(GameEventType.STARTER, 1, 0, ana),
            event(GameEventType.STARTER, 1, 0, rui),
            event(GameEventType.RED, 1, 100, ana),
            event(GameEventType.RED, 1, 200, rui, team = "THEM"),
        )
        assertEquals(100, result[ana])
        assertEquals(3000, result[rui])
    }

    @Test
    fun `a second yellow ends the stint, across halves`() {
        val result = seconds(
            event(GameEventType.STARTER, 1, 0, ana),
            event(GameEventType.YELLOW, 1, 100, ana),
            event(GameEventType.YELLOW, 2, 300, ana),
        )
        assertEquals(1800, result[ana])
    }

    @Test
    fun `without an end the half counts in full`() {
        val log = listOf(event(GameEventType.STARTER, 1, 0, ana))
        assertEquals(mapOf(ana to 2400), GameMinutes.secondsPerAthlete(log, 20))
    }
}
