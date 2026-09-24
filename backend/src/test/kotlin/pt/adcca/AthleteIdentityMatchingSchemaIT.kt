package pt.adcca

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.jdbc.core.JdbcTemplate
import pt.adcca.model.Athlete
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.ParentRepository
import java.time.LocalDate

/**
 * Verifies the V4 identity-matching migration: the trigger-maintained normalized_name column and
 * the immutable id-normalization function used by the lookup indexes.
 */
class AthleteIdentityMatchingSchemaIT : IntegrationTestBase() {

    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var jdbc: JdbcTemplate

    private fun newParent() = parentRepository.save(
        Parent(
            name = "Parent",
            email = "id-match-${System.nanoTime()}@test.com",
            relation = ParentRelation.PAI,
        ),
    )

    private fun normalizedNameOf(athleteId: java.util.UUID): String? =
        jdbc.queryForObject(
            "SELECT normalized_name FROM athletes WHERE id = ?",
            String::class.java,
            athleteId,
        )

    @Test
    fun `trigger populates normalized_name on insert (diacritics stripped, lowercased)`() {
        val athlete = athleteRepository.saveAndFlush(
            Athlete(name = "  José   Silva  ", birthDate = LocalDate.of(2015, 1, 1), gender = Gender.M, parent = newParent()),
        )
        assertEquals("jose silva", normalizedNameOf(athlete.id!!))
    }

    @Test
    fun `trigger updates normalized_name when name changes`() {
        val athlete = athleteRepository.saveAndFlush(
            Athlete(name = "João Costa", birthDate = LocalDate.of(2015, 1, 1), gender = Gender.M, parent = newParent()),
        )
        athlete.name = "Gonçalo Faria"
        athleteRepository.saveAndFlush(athlete)
        assertEquals("goncalo faria", normalizedNameOf(athlete.id!!))
    }

    @Test
    fun `athlete_normalize_id strips spaces and uppercases`() {
        val result = jdbc.queryForObject(
            "SELECT athlete_normalize_id('12345678 9zz0')",
            String::class.java,
        )
        assertEquals("123456789ZZ0", result)
    }
}
