package pt.adcca.service.identity

import java.time.Instant
import java.time.LocalDate
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Athlete
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.ParentRepository

class AthleteMatchServiceIT : IntegrationTestBase() {

    @Autowired private lateinit var service: AthleteMatchService
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var parentRepository: ParentRepository

    private val dob = LocalDate.of(2015, 3, 10)

    private fun parent() = parentRepository.saveAndFlush(
        Parent(name = "P", email = "match-${System.nanoTime()}@test.com", relation = ParentRelation.PAI),
    )

    private fun athlete(
        name: String = "João Silva",
        birthDate: LocalDate = dob,
        cc: String? = null,
        niss: String? = null,
        nif: String? = null,
        healthNumber: String? = null,
        archived: Boolean = false,
    ): Athlete {
        val a = Athlete(name = name, birthDate = birthDate, gender = Gender.M, parent = parent())
        a.cc = cc; a.niss = niss; a.nif = nif; a.healthNumber = healthNumber
        if (archived) a.deletedAt = Instant.now()
        return athleteRepository.saveAndFlush(a)
    }

    @Test
    fun `finds confident match by CC despite spacing differences`() {
        val existing = athlete(cc = "123456789ZZ0")

        val best = service.findBestMatch(
            cc = "12345678 9zz0", niss = null, nif = null, healthNumber = null,
            name = "Totally Different", birthDate = LocalDate.of(2000, 1, 1),
        )

        assertEquals(existing.id, best?.athlete?.id)
        assertEquals(MatchTier.CONFIDENT, best?.tier)
    }

    @Test
    fun `finds near-miss match by name and birthdate when no ids`() {
        val suffix = System.nanoTime()
        val existing = athlete(name = "José Antonio$suffix")

        val best = service.findBestMatch(
            cc = null, niss = null, nif = null, healthNumber = null,
            name = "jose  antonio$suffix", birthDate = dob,
        )

        assertEquals(existing.id, best?.athlete?.id)
        assertEquals(MatchTier.NEAR_MISS, best?.tier)
    }

    @Test
    fun `does not match twins (same name different birthdate)`() {
        val name = "Twin Test${System.nanoTime()}"
        athlete(name = name, birthDate = dob)

        val best = service.findBestMatch(
            cc = null, niss = null, nif = null, healthNumber = null,
            name = name, birthDate = LocalDate.of(2016, 3, 10),
        )

        assertNull(best)
    }

    @Test
    fun `does not match unrelated athlete`() {
        val unique = "Zephyrina Unrelated${System.nanoTime()}"
        athlete(name = "Maria Costa", birthDate = LocalDate.of(2010, 1, 1))

        val matches = service.findMatches(
            cc = null, niss = null, nif = null, healthNumber = null,
            name = unique, birthDate = LocalDate.of(2001, 2, 3),
        )

        assertTrue(matches.isEmpty())
    }

    @Test
    fun `includes archived athletes (returning family)`() {
        val archived = athlete(cc = "999888777AA1", archived = true)

        val best = service.findBestMatch(
            cc = "999888777AA1", niss = null, nif = null, healthNumber = null,
            name = null, birthDate = null,
        )

        assertEquals(archived.id, best?.athlete?.id)
    }

    @Test
    fun `strong id ranked before near miss`() {
        val nmName = "Ranked Near${System.nanoTime()}"
        val byId = athlete(name = "Alpha One", cc = "111222333BB2")
        athlete(name = nmName, birthDate = dob)

        val matches = service.findMatches(
            cc = "111222333BB2", niss = null, nif = null, healthNumber = null,
            name = nmName, birthDate = dob,
        )

        assertEquals(byId.id, matches.first().athlete.id)
        assertEquals(MatchTier.CONFIDENT, matches.first().tier)
    }

    @Test
    fun `excludeAthleteId drops self match`() {
        val self = athlete(cc = "555666777CC3")

        val matches = service.findMatches(
            cc = "555666777CC3", niss = null, nif = null, healthNumber = null,
            name = null, birthDate = null, excludeAthleteId = self.id,
        )

        assertTrue(matches.isEmpty())
    }

    @Test
    fun `returns empty when no identity signal provided`() {
        athlete(name = "João Silva", birthDate = dob)

        val matches = service.findMatches(
            cc = null, niss = null, nif = null, healthNumber = null,
            name = "João Silva", birthDate = null,
        )

        assertTrue(matches.isEmpty())
    }
}
