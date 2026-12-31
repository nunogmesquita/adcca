package pt.adcca.service

import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import pt.adcca.model.Athlete
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation

class SiblingRuleTest {

    private val parent = Parent(name = "Maria", email = "m@test.com", relation = ParentRelation.MAE)

    private fun athlete(name: String) =
        Athlete(name = name, birthDate = LocalDate.of(2015, 5, 10), gender = Gender.M, isCaldinhasStudent = false, parent = parent)
            .apply { id = UUID.randomUUID() }

    @Test
    fun `an only child with no links has no sibling`() {
        val only = athlete("A")

        assertThat(SiblingRule.siblingsOf(only, athletesOfParent = listOf(only))).isEmpty()
    }

    @Test
    fun `the parent's other athletes are siblings`() {
        val (a, b) = athlete("A") to athlete("B")

        assertThat(SiblingRule.siblingsOf(a, athletesOfParent = listOf(a, b))).containsExactly(b)
    }

    @Test
    fun `a linked athlete is a sibling even with another parent, and counts once with the same one`() {
        val (a, b) = athlete("A") to athlete("B")
        a.siblings.add(b)

        assertThat(SiblingRule.siblingsOf(a, athletesOfParent = listOf(a))).containsExactly(b)
        assertThat(SiblingRule.siblingsOf(a, athletesOfParent = listOf(a, b))).containsExactly(b)
    }

    @Test
    fun `an archived sibling no longer counts`() {
        val (a, b) = athlete("A") to athlete("B").apply { deletedAt = Instant.now() }
        a.siblings.add(b)

        assertThat(SiblingRule.siblingsOf(a, athletesOfParent = listOf(a, b))).isEmpty()
    }
}
