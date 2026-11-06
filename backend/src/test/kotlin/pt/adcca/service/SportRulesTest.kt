package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class SportRulesTest {

    @Test
    fun `futsal and voleibol coaches get the whole portal`() {
        assertTrue(SportRules.hasFullCoachFeatures("Futsal"))
        assertTrue(SportRules.hasFullCoachFeatures("Voleibol"))
    }

    @Test
    fun `the other sports get attendance only`() {
        listOf("Xadrez", "Dança Criativa", "Ginástica", "Adaptação ao Meio Aquático", "Prolongamento")
            .forEach { assertFalse(SportRules.hasFullCoachFeatures(it), it) }
    }
}
