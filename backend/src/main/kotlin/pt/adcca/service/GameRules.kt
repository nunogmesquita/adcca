package pt.adcca.service

import java.net.URLEncoder
import java.nio.charset.StandardCharsets
import java.time.Duration
import java.time.Instant
import java.time.LocalTime
import pt.adcca.model.enums.GameStatus
import pt.adcca.model.enums.HomeAway

/**
 * The rules every game follows, whoever saves it (admin or coach): its fixed length, where home games
 * are played, the noon placeholder of a game whose time is not known, and how a postponed game comes
 * back.
 */
object GameRules {
    const val HOME_VENUE = "Pavilhão do Colégio das Caldinhas"
    val HOME_MAPS_URL: String = searchUrl(HOME_VENUE)

    private const val FUTSAL_MINUTES = 90L
    private const val LIVE_MINUTES = 150L
    private val FUTSAL_LENGTH: Duration = Duration.ofMinutes(FUTSAL_MINUTES)
    private val VOLLEYBALL_LENGTH: Duration = Duration.ofHours(2)
    private val TBD_TIME: LocalTime = LocalTime.NOON

    /**
     * How long after kick-off a game still being recorded live counts as under way: a coach who never
     * ends it does not leave it running for good.
     */
    val LIVE_FOR: Duration = Duration.ofMinutes(LIVE_MINUTES)

    /** How long a game takes on the calendar: 1h30 for futsal, 2h for volleyball. */
    fun lengthOf(sport: String): Duration =
        if (sport == SportRules.VOLEIBOL) VOLLEYBALL_LENGTH else FUTSAL_LENGTH

    /** A game whose time is not known sits at noon, Lisbon time, on its day. */
    fun startOf(startsAt: Instant, timeTbd: Boolean): Instant =
        if (!timeTbd) {
            startsAt
        } else {
            noonOf(startsAt)
        }

    private fun noonOf(instant: Instant): Instant {
        val day = instant.atZone(CalendarRules.LISBON).toLocalDate()
        return day.atTime(TBD_TIME).atZone(CalendarRules.LISBON).toInstant()
    }

    /** A postponed game given a new date is on again; otherwise the chosen status stands. */
    fun statusAfter(requested: GameStatus?, previous: GameStatus?, dateMoved: Boolean): GameStatus {
        val status = requested ?: previous ?: GameStatus.SCHEDULED
        return if (status == GameStatus.POSTPONED && previous == GameStatus.POSTPONED && dateMoved) {
            GameStatus.SCHEDULED
        } else {
            status
        }
    }

    /** Where a game is played and its map: home games are always at the club's pavilion. */
    fun venueOf(homeAway: HomeAway, venue: String?, mapsUrl: String?): Pair<String?, String?> =
        if (homeAway == HomeAway.HOME) HOME_VENUE to HOME_MAPS_URL else venue to mapsUrl

    /** The link "ver no mapa" opens: the saved one, else a Maps search for the venue's name. */
    fun mapsLink(venue: String?, mapsUrl: String?): String? = mapsUrl ?: venue?.let(::searchUrl)

    private fun searchUrl(query: String): String =
        "https://www.google.com/maps/search/?api=1&query=" + URLEncoder.encode(query, StandardCharsets.UTF_8)
}
