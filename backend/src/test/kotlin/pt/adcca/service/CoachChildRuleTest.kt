package pt.adcca.service

import java.util.UUID
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever
import pt.adcca.model.CoachKind
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.CoachChildRepository
import pt.adcca.repository.CoachRepository

class CoachChildRuleTest {

    private val coaches = mock<CoachRepository>()
    private val links = mock<CoachChildRepository>()
    private val rule = CoachChildRule(coaches, links)

    private fun parent(nif: String? = "123456789") =
        Parent(name = "Rui", email = "Rui@Test.com", nif = nif, relation = ParentRelation.PAI)
            .apply { id = UUID.randomUUID() }

    @Test
    fun `an ordinary parent is not a coach's child`() {
        assertFalse(rule.applies(parent()))
    }

    @Test
    fun `a parent who is an active coach by email applies the discount`() {
        whenever(coaches.existsByActiveTrueAndKindAndEmailIgnoreCase(CoachKind.COACH, "Rui@Test.com")).thenReturn(true)
        assertTrue(rule.applies(parent()))
    }

    @Test
    fun `a parent who is an active coach by NIF applies the discount`() {
        whenever(coaches.existsByActiveTrueAndKindAndNif(CoachKind.COACH, "123456789")).thenReturn(true)
        assertTrue(rule.applies(parent()))
    }

    @Test
    fun `a missing NIF is never matched`() {
        whenever(coaches.existsByActiveTrueAndKindAndNif(CoachKind.COACH, "")).thenReturn(true)
        assertFalse(rule.applies(parent(nif = " ")))
    }

    @Test
    fun `a child linked to an active coach applies the discount`() {
        val parent = parent()
        whenever(links.existsByAthleteParentIdAndCoachActiveTrueAndCoachKind(parent.id!!, CoachKind.COACH))
            .thenReturn(true)
        assertTrue(rule.applies(parent))
    }

    @Test
    fun `a guardian not saved yet has no links`() {
        assertFalse(rule.applies(parent().apply { id = null }))
    }
}
