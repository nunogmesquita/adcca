package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever
import pt.adcca.model.CoachKind
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.CoachRepository

class CoachChildRuleTest {

    private val coaches = mock<CoachRepository>()
    private val rule = CoachChildRule(coaches)

    private fun parent(nif: String? = "123456789", flag: Boolean = false) =
        Parent(name = "Rui", email = "Rui@Test.com", nif = nif, relation = ParentRelation.PAI, coachChildDiscount = flag)

    @Test
    fun `an ordinary parent is not a coach's child`() {
        assertFalse(rule.applies(parent()))
    }

    @Test
    fun `the admin flag applies the discount`() {
        assertTrue(rule.applies(parent(flag = true)))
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
    fun `when the coach is no longer active only the admin flag keeps the discount`() {
        // the repository only answers for active coaches, so an inactive coach is simply no match
        assertFalse(rule.applies(parent()))
        assertTrue(rule.applies(parent(flag = true)))
    }

    @Test
    fun `the admin flag alone is not an automatic match`() {
        assertFalse(rule.isAutomatic(parent(flag = true)))
    }

    @Test
    fun `an active coach by email is an automatic match even without the flag`() {
        whenever(coaches.existsByActiveTrueAndKindAndEmailIgnoreCase(CoachKind.COACH, "Rui@Test.com")).thenReturn(true)
        assertTrue(rule.isAutomatic(parent()))
    }
}
