package pt.adcca

import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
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
import pt.adcca.service.FeeSuspensionService

/**
 * Exercises the native countSuspendedAthletes query against a real database: it must count an
 * athlete suspended directly AND athletes suspended via their parent (cascade), without double
 * counting, and respect the active-on-date window.
 */
class SuspendedAthleteCountIT : IntegrationTestBase() {

    @Autowired private lateinit var feeSuspensionRepository: FeeSuspensionRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var feeSuspensionService: FeeSuspensionService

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

    @Test
    fun `activeOn reports who each suspension in force covers`() {
        val suspendedParent = parent()
        val childOfSuspendedParent = athlete(suspendedParent)
        val otherParent = parent()
        val suspendedAthlete = athlete(otherParent)
        val unaffected = athlete(otherParent)
        feeSuspensionRepository.save(FeeSuspension(parent = suspendedParent, startDate = today, reason = "p"))
        feeSuspensionRepository.save(FeeSuspension(athlete = suspendedAthlete, startDate = today, reason = "a"))
        feeSuspensionRepository.save(
            FeeSuspension(athlete = unaffected, startDate = today.minusDays(9), endDate = today.minusDays(1), reason = "x"),
        )

        val active = feeSuspensionService.activeOn(today)

        assertTrue(active.coversAthlete(childOfSuspendedParent.id!!, suspendedParent.id!!))
        assertTrue(active.coversAthlete(suspendedAthlete.id!!, otherParent.id!!))
        assertFalse(active.coversAthlete(unaffected.id!!, otherParent.id!!))
    }
}
