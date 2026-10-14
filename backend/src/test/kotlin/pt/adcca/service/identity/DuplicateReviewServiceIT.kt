package pt.adcca.service.identity

import java.time.LocalDate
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
import pt.adcca.service.AthleteArchivingService
import pt.adcca.service.AthleteService

class DuplicateReviewServiceIT : IntegrationTestBase() {

    @Autowired private lateinit var service: DuplicateReviewService
    @Autowired private lateinit var duplicateReviewRepository: DuplicateReviewRepository
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var athleteService: AthleteService
    @Autowired private lateinit var athleteArchivingService: AthleteArchivingService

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

    private fun statusOf(review: DuplicateReview) = duplicateReviewRepository.findById(review.id!!).get().status

    @Test
    fun `deleting an athlete resolves its pending reviews`() {
        val keep = athlete("Fica${System.nanoTime()}")
        val duplicate = athlete("Apagado${System.nanoTime()}")
        val review = pendingReview(duplicate, keep)

        athleteService.deleteAthlete(duplicate.id!!)

        assertEquals(DuplicateReviewStatus.RESOLVED, statusOf(review))
    }

    @Test
    fun `archiving an athlete resolves its pending reviews`() {
        val keep = athlete("Fica${System.nanoTime()}")
        val duplicate = athlete("Arquivado${System.nanoTime()}")
        val review = pendingReview(keep, duplicate)

        athleteArchivingService.archive(duplicate.id!!)

        assertEquals(DuplicateReviewStatus.RESOLVED, statusOf(review))
    }

    @Test
    fun `listPending hides pairs with a deleted athlete`() {
        val keep = athlete("Fica${System.nanoTime()}")
        val deleted = athlete("Escondido${System.nanoTime()}")
        val review = pendingReview(deleted, keep)
        deleted.deletedAt = java.time.Instant.now()
        athleteRepository.saveAndFlush(deleted)

        assertTrue(service.listPending().none { it.id == review.id.toString() })
    }
}
