package pt.adcca.controller

import java.time.LocalDate
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Athlete
import pt.adcca.model.Coach
import pt.adcca.model.Parent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.service.discounts.DiscountClaimService

/** A sibling or coach-child discount declared on the form and not confirmed waits in the admin bell. */
class DiscountClaimIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc
    @Autowired private lateinit var athleteRepository: AthleteRepository
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var coachChildRule: pt.adcca.service.CoachChildRule
    @Autowired private lateinit var coachRepository: CoachRepository
    @Autowired private lateinit var claims: DiscountClaimService

    private fun parent() = parentRepository.saveAndFlush(
        Parent(name = "Ana Mãe", email = "claim-${System.nanoTime()}@test.com", relation = ParentRelation.MAE),
    )

    private fun athlete(parent: Parent = parent(), name: String = "Tiago ${System.nanoTime()}") =
        athleteRepository.saveAndFlush(
            Athlete(name = name, birthDate = LocalDate.of(2015, 1, 1), gender = Gender.M, parent = parent),
        )

    private fun reload(athlete: Athlete) = athleteRepository.findById(athlete.id!!).get()

    @AfterEach
    fun clearClaims() {
        athleteRepository.findAll()
            .filter { it.siblingClaimPending || it.coachChildClaimPending || it.educatorChildClaimPending }
            .forEach {
            it.siblingClaimPending = false
            it.coachChildClaimPending = false
            it.educatorChildClaimPending = false
            athleteRepository.save(it)
        }
    }

    @Test
    fun `an unconfirmed sibling claim shows in the bell until a sibling is linked`() {
        val claimed = athlete()
        claims.record(claimed, claimsSibling = true, claimsCoachChild = false)
        val sibling = athlete(name = "Irmão de outro EE")

        mockMvc.get("/api/v1/admin/notifications").andExpect {
            status { isOk() }
            jsonPath("$.siblingClaims.items[?(@.athleteId == '${claimed.id}')].parentName") { value("Ana Mãe") }
            jsonPath("$.coachChildClaims.items[?(@.athleteId == '${claimed.id}')]") { isEmpty() }
        }

        mockMvc.put("/api/v1/admin/athletes/${claimed.id}/siblings/${sibling.id}").andExpect { status { isOk() } }

        assertThat(reload(claimed).siblingClaimPending).isFalse()
        mockMvc.get("/api/v1/admin/notifications").andExpect {
            jsonPath("$.siblingClaims.items[?(@.athleteId == '${claimed.id}')]") { isEmpty() }
        }
    }

    @Test
    fun `a sibling claim the records confirm is not recorded`() {
        val parent = parent()
        athlete(parent)
        val second = athlete(parent)

        claims.record(second, claimsSibling = true, claimsCoachChild = false)

        assertThat(reload(second).siblingClaimPending).isFalse()
    }

    @Test
    fun `an admin can reject a claim`() {
        val claimed = athlete()
        claims.record(claimed, claimsSibling = true, claimsCoachChild = true)

        mockMvc.post("/api/v1/admin/notifications/discount-claims/${claimed.id}/SIBLING/reject")
            .andExpect { status { isNoContent() } }

        val after = reload(claimed)
        assertThat(after.siblingClaimPending).isFalse()
        assertThat(after.coachChildClaimPending).isTrue()
    }

    @Test
    fun `an educator-child answer counts at once and an admin can confirm it`() {
        val claimed = athlete().also { it.isEducatorChild = true }
        claims.record(claimed, claimsSibling = false, claimsCoachChild = false, newEducatorChild = true)

        mockMvc.get("/api/v1/admin/notifications").andExpect {
            jsonPath("$.educatorChildClaims.items[?(@.athleteId == '${claimed.id}')].parentName") { value("Ana Mãe") }
        }

        mockMvc.post("/api/v1/admin/notifications/discount-claims/${claimed.id}/EDUCATOR_CHILD/confirm")
            .andExpect { status { isNoContent() } }

        val after = reload(claimed)
        assertThat(after.educatorChildClaimPending).isFalse()
        assertThat(after.isEducatorChild).isTrue()
        mockMvc.get("/api/v1/admin/notifications").andExpect {
            jsonPath("$.educatorChildClaims.items[?(@.athleteId == '${claimed.id}')]") { isEmpty() }
        }
    }

    @Test
    fun `rejecting an educator-child answer takes the discount away`() {
        val claimed = athlete().also { it.isEducatorChild = true }
        claims.record(claimed, claimsSibling = false, claimsCoachChild = false, newEducatorChild = true)

        mockMvc.post("/api/v1/admin/notifications/discount-claims/${claimed.id}/EDUCATOR_CHILD/reject")
            .andExpect { status { isNoContent() } }

        val after = reload(claimed)
        assertThat(after.educatorChildClaimPending).isFalse()
        assertThat(after.isEducatorChild).isFalse()
    }

    @Test
    fun `an educator-child answer the admin already unticked leaves the bell`() {
        val claimed = athlete().also { it.isEducatorChild = true }
        claims.record(claimed, claimsSibling = false, claimsCoachChild = false, newEducatorChild = true)
        athleteRepository.saveAndFlush(reload(claimed).also { it.isEducatorChild = false })

        mockMvc.get("/api/v1/admin/notifications").andExpect {
            jsonPath("$.educatorChildClaims.items[?(@.athleteId == '${claimed.id}')]") { isEmpty() }
        }
    }

    @Test
    fun `linking the coach settles a coach-child claim and gives the discount`() {
        val claimed = athlete()
        claims.record(claimed, claimsSibling = false, claimsCoachChild = true)
        val coach = coachRepository.saveAndFlush(Coach(name = "Rui Treinador ${System.nanoTime()}"))

        mockMvc.get("/api/v1/admin/notifications").andExpect {
            jsonPath("$.coachChildClaims.items[?(@.athleteId == '${claimed.id}')]") { isNotEmpty() }
        }

        mockMvc.post("/api/v1/admin/coaches/${coach.id}/children") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"athleteId":"${claimed.id}"}"""
        }.andExpect { status { isNoContent() } }

        assertThat(reload(claimed).coachChildClaimPending).isFalse()
        assertThat(coachChildRule.applies(parentRepository.findById(claimed.parent.id!!).get())).isTrue()
        mockMvc.get("/api/v1/admin/notifications").andExpect {
            jsonPath("$.coachChildClaims.items[?(@.athleteId == '${claimed.id}')]") { isEmpty() }
        }
    }
}
