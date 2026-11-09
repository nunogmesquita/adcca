package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import pt.adcca.model.enums.AgeBand
import pt.adcca.model.enums.PlayerPosition

class TeamFeaturesTest {

    @Test
    fun `a futsal escalão keeps exactly what its age rules give it`() {
        AgeBand.entries.forEach { band ->
            val rules = AgeRules.of("Futsal", band.level)!!
            val features = TeamFeatures.of("Futsal", band.level)
            assertTrue(features.full && features.games && features.liveGame && features.physical, band.level)
            assertFalse(features.setScores, band.level)
            assertEquals(rules.planning, features.planning, band.level)
            assertEquals(rules.tagging, features.tagging, band.level)
            assertEquals(rules.tagging, features.video, band.level)
            assertEquals(rules.tactics, features.tactics, band.level)
            assertEquals(rules.wellness, features.wellness, band.level)
            assertEquals(rules.loadNumbers, features.loadNumbers, band.level)
            assertEquals(rules.maturity, features.maturity, band.level)
            assertEquals(rules.positions, features.showPositions, band.level)
            assertEquals(rules.playerRatings, features.playerRatings, band.level)
            assertEquals(rules.competitiveStats, features.competitiveStats, band.level)
            assertEquals(rules.isolatedTechniqueWarning, features.isolatedTechniqueWarning, band.level)
            assertEquals(rules.fitnessTests, features.fitnessTests, band.level)
            assertTrue(features.playbook && features.warmup && features.growth && features.emd, band.level)
        }
    }

    @Test
    fun `a futsal level that is not an escalão keeps games and physical data but nothing escalão-made`() {
        val features = TeamFeatures.of("Futsal", "Veteranos")
        assertTrue(features.games && features.liveGame && features.physical)
        assertEquals(PlanningNeed.NONE, features.planning)
        assertFalse(features.playbook || features.warmup || features.tagging || features.emd || features.growth)
        assertTrue(features.loadNumbers && features.showPositions && features.competitiveStats)
    }

    @Test
    fun `volleyball has games with set results, optional planning and the whole physical side`() {
        listOf("Minis A", "Infantis", "Iniciadas", "Cadetes").forEach { level ->
            val features = TeamFeatures.of("Voleibol", level)
            assertTrue(features.full && features.games && features.setScores, level)
            assertFalse(features.liveGame || features.video || features.playbook || features.warmup, level)
            assertFalse(features.tagging || features.tactics || features.playerRatings || features.goalkeeper, level)
            assertEquals(PlanningNeed.OPTIONAL, features.planning, level)
            assertTrue(features.physical && features.wellness && features.loadNumbers, level)
            assertTrue(features.growth && features.maturity && features.emd, level)
            assertTrue(features.fitnessTests.isEmpty(), level)
        }
    }

    @Test
    fun `volleyball positions are its own, and the Minis play without them`() {
        val infantis = TeamFeatures.of("Voleibol", "Infantis")
        assertEquals(PlayerPosition.of("Voleibol"), infantis.positions)
        assertTrue(infantis.showPositions)
        listOf("Minis A", "Minis B", "MINIS").forEach { level ->
            val minis = TeamFeatures.of("Voleibol", level)
            assertTrue(minis.positions.isEmpty(), level)
            assertFalse(minis.showPositions, level)
        }
        assertFalse(PlayerPosition.LIBERO in TeamFeatures.of("Futsal", "Iniciados").positions)
        assertFalse(PlayerPosition.GR in infantis.positions)
    }

    @Test
    fun `volleyball Infantis do not borrow the futsal Infantis rules`() {
        assertFalse(TeamFeatures.of("Voleibol", "Infantis").liveGame)
        assertTrue(TeamFeatures.of("Futsal", "Infantis").liveGame)
    }

    @Test
    fun `the other sports have the calendar, attendance and roster only`() {
        listOf("Xadrez", "Dança Criativa", "Ginástica", "Prolongamento").forEach { sport ->
            val features = TeamFeatures.of(sport, "Iniciação")
            Feature.entries.forEach { assertFalse(features.allows(it), "$sport $it") }
        }
    }

    @Test
    fun `volleyball allows games, planning, physical and staff but not the futsal game tools`() {
        val features = TeamFeatures.of("Voleibol", "Infantis")
        listOf(Feature.GAMES, Feature.PLANNING, Feature.PHYSICAL, Feature.STAFF)
            .forEach { assertTrue(features.allows(it), it.name) }
        listOf(Feature.LIVE_GAME, Feature.VIDEO, Feature.PLAYBOOK, Feature.WARMUP)
            .forEach { assertFalse(features.allows(it), it.name) }
    }
}
