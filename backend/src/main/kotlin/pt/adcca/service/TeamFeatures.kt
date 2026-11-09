package pt.adcca.service

import pt.adcca.model.Team
import pt.adcca.model.enums.PlayerPosition

/** A part of the coach portal a team may or may not have, for the backend gates. */
enum class Feature { GAMES, LIVE_GAME, VIDEO, PLAYBOOK, WARMUP, PLANNING, PHYSICAL, STAFF }

/**
 * Everything the coach portal shows or records for one team, worked out from its sport and, for
 * futsal, its escalão. The one place these switches live: the frontend reads them from the team and
 * the backend gates with [allows], so the two can't disagree.
 *
 * Futsal comes straight from [AgeRules], so a futsal team behaves as it did before this object.
 * Volleyball has games with set results but no live recording, optional planning without princípios,
 * and the whole physical side. Every other sport has the calendar, attendance and the roster only.
 */
data class TeamFeatures(
    /** The calendar, attendance and roster are everyone's; the rest of the portal is not. */
    val full: Boolean,
    /** Games, call-ups, typed results and game effort. */
    val games: Boolean,
    /** The live game, its log, the futsal game and season stats. */
    val liveGame: Boolean,
    /** Results typed set by set (volleyball) instead of goals. */
    val setScores: Boolean,
    val video: Boolean,
    /** The caderno tático and the game plan. */
    val playbook: Boolean,
    val warmup: Boolean,
    val planning: PlanningNeed,
    /** Exercises and sessions tagged with the referencial's princípios, and the team's nível. */
    val tagging: Boolean,
    val isolatedTechniqueWarning: Boolean,
    val tactics: Boolean,
    val physical: Boolean,
    val wellness: Boolean,
    val loadNumbers: Boolean,
    /** Growth records and the birth quarter. */
    val growth: Boolean,
    val maturity: Boolean,
    /** The exame médico desportivo. */
    val emd: Boolean,
    /** The test battery of the escalão, by metric code; empty when the coach chooses freely. */
    val fitnessTests: List<String>,
    /** Goalkeepers: their tests, the GR staff function, the GR position. */
    val goalkeeper: Boolean,
    /** The positions a player of this team may have; empty when the sport records none. */
    val positions: List<PlayerPosition>,
    /** Whether positions are shown on the roster and call-ups. */
    val showPositions: Boolean,
    val playerRatings: Boolean,
    /** Leaderboards, top scorers and win percentage, hidden from the youngest. */
    val competitiveStats: Boolean,
) {
    fun allows(feature: Feature): Boolean = when (feature) {
        Feature.GAMES -> games
        Feature.LIVE_GAME -> liveGame
        Feature.VIDEO -> video
        Feature.PLAYBOOK -> playbook
        Feature.WARMUP -> warmup
        Feature.PLANNING -> full
        Feature.PHYSICAL -> physical
        Feature.STAFF -> full
    }

    companion object {
        private val LEAN = TeamFeatures(
            full = false, games = false, liveGame = false, setScores = false, video = false, playbook = false,
            warmup = false, planning = PlanningNeed.NONE, tagging = false, isolatedTechniqueWarning = false,
            tactics = false, physical = false, wellness = false, loadNumbers = false, growth = false,
            maturity = false, emd = false, fitnessTests = emptyList(), goalkeeper = false,
            positions = emptyList(), showPositions = false, playerRatings = false, competitiveStats = false,
        )

        fun of(sport: String, level: String): TeamFeatures = when (sport) {
            SportRules.FUTSAL -> futsal(AgeRules.of(sport, level))
            SportRules.VOLEIBOL -> volleyball(level)
            else -> LEAN
        }

        fun of(team: Team): TeamFeatures = of(team.activity.sport, team.activity.level)

        /** A futsal team whose level is not an escalão keeps the games and physical side, as before. */
        private fun futsal(rules: AgeRules?) = TeamFeatures(
            full = true,
            games = true,
            liveGame = true,
            setScores = false,
            video = rules?.tagging == true,
            playbook = rules != null,
            warmup = rules != null,
            planning = rules?.planning ?: PlanningNeed.NONE,
            tagging = rules?.tagging == true,
            isolatedTechniqueWarning = rules?.isolatedTechniqueWarning == true,
            tactics = rules?.tactics == true,
            physical = true,
            wellness = rules?.wellness == true,
            loadNumbers = rules?.loadNumbers ?: true,
            growth = rules != null,
            maturity = rules?.maturity == true,
            emd = rules != null,
            fitnessTests = rules?.fitnessTests.orEmpty(),
            goalkeeper = true,
            positions = PlayerPosition.of(SportRules.FUTSAL),
            showPositions = rules?.positions ?: true,
            playerRatings = rules?.playerRatings == true,
            competitiveStats = rules?.competitiveStats ?: true,
        )

        /** Every volleyball escalão records the same, except that Minis play without fixed positions. */
        private fun volleyball(level: String): TeamFeatures {
            val positions = if (SportRules.isMinis(level)) emptyList() else PlayerPosition.of(SportRules.VOLEIBOL)
            return TeamFeatures(
                full = true,
                games = true,
                liveGame = false,
                setScores = true,
                video = false,
                playbook = false,
                warmup = false,
                planning = PlanningNeed.OPTIONAL,
                tagging = false,
                isolatedTechniqueWarning = false,
                tactics = false,
                physical = true,
                wellness = true,
                loadNumbers = true,
                growth = true,
                maturity = true,
                emd = true,
                fitnessTests = emptyList(),
                goalkeeper = false,
                positions = positions,
                showPositions = positions.isNotEmpty(),
                playerRatings = false,
                competitiveStats = true,
            )
        }
    }
}
