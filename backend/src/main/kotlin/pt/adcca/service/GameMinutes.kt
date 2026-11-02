package pt.adcca.service

import java.util.UUID
import pt.adcca.model.GameEvent
import pt.adcca.model.enums.GameEventType

/**
 * Seconds each player was on court, read from the live log: the same reading as `playersOf` in the
 * frontend's `liveStats.ts`, so the club view and a game's report agree.
 */
object GameMinutes {
    private const val SECONDS_PER_MINUTE = 60
    private const val SECOND_YELLOW = 2
    private const val OURS = "US"

    fun secondsPerAthlete(events: List<GameEvent>, halfMinutes: Int): Map<UUID, Int> {
        val sorted = events.sortedWith(compareBy({ it.half }, { it.second }, { it.seq }))
        val totals = mutableMapOf<UUID, Int>()
        var onCourt = emptySet<UUID>()
        for (half in 1..2) {
            val end = sorted.find { it.type == GameEventType.END_HALF && it.half == half }?.second
                ?: (halfMinutes * SECONDS_PER_MINUTE)
            onCourt = playHalf(sorted, half, end, onCourt, totals)
        }
        return totals
    }

    /** Credits a half to [totals]; those still on court at the end start the next one on court. */
    private fun playHalf(
        sorted: List<GameEvent>,
        half: Int,
        end: Int,
        startingOnCourt: Set<UUID>,
        totals: MutableMap<UUID, Int>,
    ): Set<UUID> {
        val court = Court(startingOnCourt, totals)
        val yellows = sorted.filter { it.type == GameEventType.YELLOW && it.team == OURS && it.half < half }
            .groupingBy { it.athleteId }.eachCount().toMutableMap()
        sorted.filter { it.half == half }.forEach { event ->
            event.athleteId?.let { apply(event, it, court, yellows) }
        }
        return court.close(end)
    }

    private fun apply(event: GameEvent, athlete: UUID, court: Court, yellows: MutableMap<UUID?, Int>) {
        val ours = event.team == OURS
        when (event.type) {
            GameEventType.STARTER, GameEventType.RETURN -> court.enter(athlete, event.second)
            GameEventType.SUBSTITUTION -> event.athleteInId?.let {
                court.leave(athlete, event.second)
                court.enter(it, event.second)
            }
            GameEventType.RED -> if (ours) court.leave(athlete, event.second)
            GameEventType.YELLOW -> if (ours && yellows.merge(athlete, 1, Int::plus) == SECOND_YELLOW) {
                court.leave(athlete, event.second)
            }
            else -> Unit
        }
    }

    /** Who is on court in a half, and since when. */
    private class Court(startingOnCourt: Set<UUID>, private val totals: MutableMap<UUID, Int>) {
        private val entered = startingOnCourt.associateWith { 0 }.toMutableMap()

        fun enter(athlete: UUID, second: Int) {
            entered[athlete] = second
        }

        fun leave(athlete: UUID, second: Int) {
            entered.remove(athlete)?.let { totals.merge(athlete, maxOf(0, second - it), Int::plus) }
        }

        fun close(end: Int): Set<UUID> {
            val stillOn = entered.keys.toSet()
            stillOn.forEach { leave(it, end) }
            return stillOn
        }
    }
}
