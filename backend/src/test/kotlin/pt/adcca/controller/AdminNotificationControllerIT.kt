package pt.adcca.controller

import java.time.LocalDate
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Athlete
import pt.adcca.model.DuplicateMatchType
import pt.adcca.model.DuplicateReview
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.DuplicateReviewRepository
import pt.adcca.repository.ParentRepository

class AdminNotificationControllerIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var duplicateReviewRepository: DuplicateReviewRepository

    private fun athlete(name: String): Athlete {
        val parent = parentRepository.saveAndFlush(
            Parent(name = "P", email = "notif-${System.nanoTime()}@test.com", relation = ParentRelation.PAI),
        )
        return athleteRepository.saveAndFlush(
            Athlete(name = name, birthDate = LocalDate.of(2015, 1, 1), gender = Gender.M, parent = parent),
        )
    }

    private fun review(matchType: DuplicateMatchType): DuplicateReview {
        val a = athlete("Notif A${System.nanoTime()}")
        val b = athlete("Notif B${System.nanoTime()}")
        return duplicateReviewRepository.saveAndFlush(
            DuplicateReview(
                newAthleteId = a.id!!,
                matchedAthleteId = b.id!!,
                pairKey = DuplicateReview.pairKeyOf(a.id!!, b.id!!),
                matchType = matchType,
            ),
        )
    }

    @Test
    fun `lists strong-ID duplicates before near misses and counts them in the badge`() {
        duplicateReviewRepository.deleteAll()
        val nearMiss = review(DuplicateMatchType.NEAR_MISS)
        val confident = review(DuplicateMatchType.CONFIDENT)

        mockMvc.get("/api/v1/admin/notifications").andExpect {
            status { isOk() }
            jsonPath("$.badgeCount") { value(2) }
            jsonPath("$.duplicates.total") { value(2) }
            jsonPath("$.duplicates.items[0].id") { value(confident.id.toString()) }
            jsonPath("$.duplicates.items[0].matchType") { value("CONFIDENT") }
            jsonPath("$.duplicates.items[1].id") { value(nearMiss.id.toString()) }
        }
    }
}
