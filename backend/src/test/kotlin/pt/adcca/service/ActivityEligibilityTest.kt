package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import pt.adcca.error.BadRequestException
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation

class ActivityEligibilityTest {

    private val parent = Parent(name = "P", email = "p@t.com", relation = ParentRelation.PAI)

    private fun athlete(year: Int, schoolYear: String? = null) =
        Athlete(name = "A", birthDate = LocalDate.of(year, 5, 1), gender = Gender.M, parent = parent)
            .apply { this.schoolYear = schoolYear }

    private fun activity(birthYears: List<Int> = emptyList(), schoolYears: List<String> = emptyList()) =
        Activity(
            sport = "Futsal", level = "Iniciados", season = "2026/2027",
            price = BigDecimal.TEN, location = "Pav",
        ).apply {
            this.birthYears = birthYears
            this.schoolYears = schoolYears
        }

    @Test
    fun `eligible by birth year`() =
        assertTrue(ActivityEligibility.isEligible(athlete(2012), activity(birthYears = listOf(2011, 2012))))

    @Test
    fun `eligible by school year alone`() =
        assertTrue(ActivityEligibility.isEligible(athlete(2000, "ANO_6"), activity(schoolYears = listOf("ANO_6"))))

    @Test
    fun `not eligible when neither matches`() =
        assertFalse(ActivityEligibility.isEligible(athlete(2000, "ANO_1"), activity(listOf(2012), listOf("ANO_6"))))

    @Test
    fun `an activity listing nothing is open to nobody`() =
        assertFalse(ActivityEligibility.isEligible(athlete(2012), activity()))

    @Test
    fun `younger than every listed birth year is playing up`() {
        assertTrue(ActivityEligibility.isPlayingUp(athlete(2014), activity(birthYears = listOf(2011, 2012))))
        assertFalse(ActivityEligibility.isPlayingUp(athlete(2012), activity(birthYears = listOf(2011, 2012))))
        assertFalse(ActivityEligibility.isPlayingUp(athlete(2010), activity(birthYears = listOf(2011, 2012))))
        assertFalse(ActivityEligibility.isPlayingUp(athlete(2014), activity()))
    }

    @Test
    fun `parents are refused anything but eligible, admins may play up`() {
        val up = athlete(2014)
        val target = activity(birthYears = listOf(2011, 2012))
        val ex = assertThrows(BadRequestException::class.java) { ActivityEligibility.requireEligible(up, target) }
        assertTrue(ex.message!!.contains("Atleta não elegível para Futsal Iniciados"))
        ActivityEligibility.requireEligibleOrPlayingUp(up, target)
        assertThrows(BadRequestException::class.java) {
            ActivityEligibility.requireEligibleOrPlayingUp(athlete(2005), target)
        }
    }
}
