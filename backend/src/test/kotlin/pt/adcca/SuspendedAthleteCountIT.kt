package pt.adcca

import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import pt.adcca.model.Athlete
import pt.adcca.model.FeeSuspension
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.FeeSuspensionRepository
import pt.adcca.repository.ParentRepository

/**
 * Exercises the native countSuspendedAthletes query against a real database: it must count an
 * athlete suspended directly AND athletes suspended via their parent (cascade), without double
 * counting, and respect the active-on-date window.
 */
class SuspendedAthleteCountIT : IntegrationTestBase() {

    @Autowired private lateinit var feeSuspensionRepository: FeeSuspensionRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository

    private val today = LocalDate.of(2026, 10, 15)

    @BeforeEach
    fun clean() {
        feeSuspensionRepository.deleteAll()
    }

    private fun parent(): Parent =
        parentRepository.save(
            Parent(name = "P", email = "susp-${System.nanoTime()}@t.com", relation = ParentRelation.MAE),
        )

    private fun athlete(p: Parent): Athlete =
        athleteRepository.save(
            Athlete(name = "A", birthDate = LocalDate.of(2015, 1, 1), gender = Gender.M, parent = p),
        )

    @Test
    fun `counts directly suspended athletes`() {
        val p = parent()
        val a = athlete(p)
        feeSuspensionRepository.save(FeeSuspension(athlete = a, startDate = today.minusDays(1), reason = "x"))

        assertEquals(1L, feeSuspensionRepository.countSuspendedAthletes(today))
    }

    @Test
    fun `counts parent-cascaded athletes`() {
        val p = parent()
        athlete(p)
        athlete(p)
        feeSuspensionRepository.save(FeeSuspension(parent = p, startDate = today.minusDays(1), reason = "x"))

        assertEquals(2L, feeSuspensionRepository.countSuspendedAthletes(today))
    }

    @Test
    fun `does not double count an athlete suspended directly and via parent`() {
        val p = parent()
        val a = athlete(p)
        feeSuspensionRepository.save(FeeSuspension(athlete = a, startDate = today.minusDays(1), reason = "direct"))
        feeSuspensionRepository.save(FeeSuspension(parent = p, startDate = today.minusDays(1), reason = "parent"))

        assertEquals(1L, feeSuspensionRepository.countSuspendedAthletes(today))
    }

    @Test
    fun `ignores suspensions not active on the date`() {
        val p = parent()
        val a = athlete(p)
        feeSuspensionRepository.save(
            FeeSuspension(
                athlete = a, startDate = today.minusDays(10), endDate = today.minusDays(1), reason = "expired",
            ),
        )

        assertEquals(0L, feeSuspensionRepository.countSuspendedAthletes(today))
    }
}
