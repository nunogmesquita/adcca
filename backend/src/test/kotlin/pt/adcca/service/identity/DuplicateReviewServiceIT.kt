package pt.adcca.service.identity

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Athlete
import pt.adcca.model.DuplicateReview
import pt.adcca.model.DuplicateReviewStatus
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.DuplicateReviewRepository
import pt.adcca.repository.ParentRepository
import java.time.LocalDate

class DuplicateReviewServiceIT : IntegrationTestBase() {

    @Autowired private lateinit var service: DuplicateReviewService
    @Autowired private lateinit var duplicateReviewRepository: DuplicateReviewRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var parentRepository: ParentRepository

    private fun athlete(name: String): Athlete {
        val parent = parentRepository.saveAndFlush(
            Parent(name = "P", email = "dr-svc-${System.nanoTime()}@test.com", relation = ParentRelation.PAI),
        )
        return athleteRepository.saveAndFlush(
            Athlete(name = name, birthDate = LocalDate.of(2015, 1, 1), gender = Gender.M, parent = parent),
        )
    }

    private fun pendingReview(newA: Athlete, matched: Athlete): DuplicateReview =
        duplicateReviewRepository.saveAndFlush(
            DuplicateReview(
                newAthleteId = newA.id!!,
                matchedAthleteId = matched.id!!,
                pairKey = DuplicateReview.pairKeyOf(newA.id!!, matched.id!!),
            ),
        )

    @Test
    fun `listPending returns reviews with athlete names`() {
        val newA = athlete("New One${System.nanoTime()}")
        val matched = athlete("Matched One${System.nanoTime()}")
        val review = pendingReview(newA, matched)

        val result = service.listPending().first { it.id == review.id.toString() }

        assertEquals(newA.name, result.newAthleteName)
        assertEquals(matched.name, result.matchedAthleteName)
    }

    @Test
    fun `resolve marks review resolved and drops it from pending`() {
        val review = pendingReview(athlete("R New${System.nanoTime()}"), athlete("R Match${System.nanoTime()}"))

        service.resolve(review.id!!)

        val reloaded = duplicateReviewRepository.findById(review.id!!).orElseThrow()
        assertEquals(DuplicateReviewStatus.RESOLVED, reloaded.status)
        assertNotNull(reloaded.resolvedAt)
        assertTrue(service.listPending().none { it.id == review.id.toString() })
    }

    @Test
    fun `dismiss marks review dismissed`() {
        val review = pendingReview(athlete("D New${System.nanoTime()}"), athlete("D Match${System.nanoTime()}"))

        service.dismiss(review.id!!)

        val reloaded = duplicateReviewRepository.findById(review.id!!).orElseThrow()
        assertEquals(DuplicateReviewStatus.DISMISSED, reloaded.status)
        assertNotNull(reloaded.resolvedAt)
    }

    @Test
    fun `pendingCount counts only pending`() {
        val before = service.pendingCount()
        val review = pendingReview(athlete("C New${System.nanoTime()}"), athlete("C Match${System.nanoTime()}"))
        assertEquals(before + 1, service.pendingCount())

        service.resolve(review.id!!)
        assertEquals(before, service.pendingCount())
    }
}
