package pt.adcca.controller.dto

import jakarta.validation.Validation
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.time.LocalDate

class AdminEnrollmentDtosValidationTest {

    private val validator = Validation.buildDefaultValidatorFactory().validator

    private val spacedCc = "12345678 9 ZZ4"

    private fun athlete(cc: String?) = AdminAthleteRequest(
        name = "Ana Silva",
        birthDate = LocalDate.of(2015, 3, 1),
        gender = "F",
        cc = cc,
    )

    private fun parent(cc: String?) = AdminParentRequest(
        name = "João Silva",
        email = "joao@example.com",
        phone = "912345678",
        cc = cc,
        relation = "PAI",
    )

    private fun invalidFields(request: Any) = validator.validate(request).map { it.propertyPath.toString() }.toSet()

    @Test
    fun `a CC written with spaces fits the athlete and the EE, as in every other form`() {
        assertEquals(14, spacedCc.length)
        assertTrue(validator.validate(athlete(spacedCc)).isEmpty())
        assertTrue(validator.validate(parent(spacedCc)).isEmpty())
    }

    @Test
    fun `a CC longer than the column is still rejected`() {
        val tooLong = "12345678 9 ZZ45"

        assertEquals(setOf("cc"), invalidFields(athlete(tooLong)))
        assertEquals(setOf("cc"), invalidFields(parent(tooLong)))
    }
}
