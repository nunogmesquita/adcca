package pt.adcca.service.parentportal

import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import pt.adcca.model.Athlete
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation

class CampEligibilityTest {

    private val parent = Parent(name = "Ana", email = "ana@test.com", relation = ParentRelation.MAE)

    private fun child(birthDate: LocalDate, schoolYear: String? = null) =
        Athlete(name = "Tomás", birthDate = birthDate, gender = Gender.M, parent = parent)
            .also { it.schoolYear = schoolYear }

    @Test
    fun `the ferias take children from 6 to 13 on the day the edition starts`() {
        val start = LocalDate.of(2026, 12, 21)

        assertEquals(false, CampEligibility.feriasAge(child(LocalDate.of(2020, 12, 22)), start)) // 5
        assertEquals(true, CampEligibility.feriasAge(child(LocalDate.of(2020, 12, 21)), start)) // turns 6 that day
        assertEquals(true, CampEligibility.feriasAge(child(LocalDate.of(2013, 1, 1)), start)) // 13
        assertEquals(false, CampEligibility.feriasAge(child(LocalDate.of(2012, 12, 21)), start)) // turns 14 that day
    }

    @Test
    fun `the colonias take the 3rd and 4th year, and nobody with no year on record`() {
        val born = LocalDate.of(2016, 3, 3)

        assertEquals(true, CampEligibility.coloniasYear(child(born, "ANO_3")))
        assertEquals(true, CampEligibility.coloniasYear(child(born, "ANO_4")))
        assertEquals(false, CampEligibility.coloniasYear(child(born, "ANO_5")))
        assertEquals(false, CampEligibility.coloniasYear(child(born, null)))
    }
}
