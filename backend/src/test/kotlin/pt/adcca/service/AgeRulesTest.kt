package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import pt.adcca.model.enums.AgeBand
import pt.adcca.model.enums.Nivel

class AgeRulesTest {

    private fun rules(level: String) = AgeRules.of(SportRules.FUTSAL, level)!!

    @Test
    fun `every futsal level the club uses is an escalão, whatever its case`() {
        assertEquals(
            AgeBand.entries.toList(),
            listOf("Petizes", "Traquinas", "Benjamins", "Infantis", "Iniciados", "Juvenis", "Juniores")
                .map { rules(it).ageBand },
        )
        assertEquals(AgeBand.U15, rules(" INICIADOS ").ageBand)
    }

    @Test
    fun `other sports and unknown levels have no age rules`() {
        assertNull(AgeRules.of(SportRules.VOLEIBOL, "Iniciados"))
        assertNull(AgeRules.of(SportRules.FUTSAL, "Seniores"))
    }

    @Test
    fun `the youngest record attendance and minutes only`() {
        val petizes = rules("Petizes")
        assertFalse(petizes.tagging)
        assertEquals(PlanningNeed.NONE, petizes.planning)
        assertFalse(petizes.competitiveStats)
        assertNull(petizes.ageBand.defaultNivel)
    }

    @Test
    fun `U11 tags and plans if it wants, with no competitive numbers`() {
        val benjamins = rules("Benjamins")
        assertTrue(benjamins.tagging)
        assertEquals(PlanningNeed.OPTIONAL, benjamins.planning)
        assertFalse(benjamins.competitiveStats)
    }

    @Test
    fun `U13 must plan and gets tactics, but positions and load numbers wait for U15`() {
        val infantis = rules("Infantis")
        assertEquals(PlanningNeed.REQUIRED, infantis.planning)
        assertTrue(infantis.tactics)
        assertFalse(infantis.positions)
        assertFalse(infantis.loadNumbers)
        assertTrue(rules("Iniciados").positions)
        assertTrue(rules("Iniciados").loadNumbers)
    }

    @Test
    fun `each escalão starts from the FPF level`() {
        assertEquals(Nivel.BASICO, rules("Benjamins").ageBand.defaultNivel)
        assertEquals(Nivel.ELEMENTAR, rules("Infantis").ageBand.defaultNivel)
        assertEquals(Nivel.INTERMEDIARIO, rules("Iniciados").ageBand.defaultNivel)
        assertEquals(Nivel.ESPECIALIZACAO, rules("Juniores").ageBand.defaultNivel)
    }
}
