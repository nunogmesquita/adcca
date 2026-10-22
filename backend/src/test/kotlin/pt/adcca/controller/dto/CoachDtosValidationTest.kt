package pt.adcca.controller.dto

import jakarta.validation.Validation
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class CoachDtosValidationTest {

    private val validator = Validation.buildDefaultValidatorFactory().validator

    private fun coach(
        phone: String? = null,
        email: String? = null,
        nif: String? = null,
        cc: String? = null,
    ) = CreateCoachRequest(fullName = "João Silva", phone = phone, email = email, nif = nif, cc = cc)

    private fun invalidFields(request: Any) = validator.validate(request).map { it.propertyPath.toString() }.toSet()

    @Test
    fun `a coach with well-formed contact data is valid`() {
        val request = coach("912345678", "joao@adcca.pt", "123456789", "12345678 9ZZ4")

        assertTrue(validator.validate(request).isEmpty())
    }

    @Test
    fun `blank optional fields are accepted`() {
        assertTrue(validator.validate(coach(phone = "", email = "", nif = "", cc = "")).isEmpty())
    }

    @Test
    fun `malformed phone, email, nif and cc are rejected`() {
        val request = coach(phone = "12345", email = "not-an-email", nif = "12345", cc = "ABC")

        assertEquals(setOf("phone", "email", "nif", "cc"), invalidFields(request))
    }

    @Test
    fun `a 14 character cc with spaces fits the column`() {
        assertTrue(validator.validate(coach(cc = "12345678 9ZZ4")).isEmpty())
    }

    @Test
    fun `competition numbers cannot be negative and the opponent list is capped`() {
        val request = UpdateCompetitionRequest(
            competitionName = "Liga",
            points = -1,
            wins = -2,
            nextOpponents = List(UpdateCompetitionRequest.MAX_NEXT_OPPONENTS + 1) { "Equipa $it" },
        )

        assertEquals(setOf("points", "wins", "nextOpponents"), invalidFields(request))
    }

    @Test
    fun `an injury description over the column size is rejected`() {
        val request = UpdateClinicalStatusRequest(
            status = pt.adcca.model.enums.ClinicalStatus.INJURED,
            injuryDescription = "x".repeat(501),
        )

        assertEquals(setOf("injuryDescription"), invalidFields(request))
    }
}
