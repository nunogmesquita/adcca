package pt.adcca.service

import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import pt.adcca.model.Athlete
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation

class SiblingRuleTest {

    private val parent = Parent(name = "Maria", email = "m@test.com", relation = ParentRelation.MAE)

    private fun athlete(name: String) =
        Athlete(name = name, birthDate = LocalDate.of(2015, 5, 10), gender = Gender.M, isCaldinhasStudent = false, parent = parent)

    @Test
    fun `an only child with no links has no sibling`() {
        assertFalse(SiblingRule.applies(athlete("A"), athletesOfParent = 1))
    }

    @Test
    fun `another athlete of the same parent makes a sibling`() {
        assertTrue(SiblingRule.applies(athlete("A"), athletesOfParent = 2))
    }

    @Test
    fun `an explicit sibling link makes a sibling even for different parents`() {
        val a = athlete("A")
        a.siblings.add(athlete("B"))
        assertTrue(SiblingRule.applies(a, athletesOfParent = 1))
    }

    @Test
    fun `an archived sibling no longer counts`() {
        val a = athlete("A")
        a.siblings.add(athlete("B").apply { deletedAt = java.time.Instant.now() })
        assertFalse(SiblingRule.applies(a, athletesOfParent = 1))
    }
}
