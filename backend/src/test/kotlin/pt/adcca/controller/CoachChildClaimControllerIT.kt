package pt.adcca.controller

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import pt.adcca.IntegrationTestBase
import pt.adcca.model.CoachChildClaim
import pt.adcca.model.CoachChildClaimStatus
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.CoachChildClaimRepository
import pt.adcca.repository.ParentRepository

class CoachChildClaimControllerIT : IntegrationTestBase() {

    @Autowired private lateinit var mockMvc: MockMvc
    @Autowired private lateinit var parentRepository: ParentRepository
    @Autowired private lateinit var claimRepository: CoachChildClaimRepository

    private fun claim(): CoachChildClaim {
        claimRepository.deleteAll()
        val parent = parentRepository.saveAndFlush(
            Parent(name = "Claim Parent", email = "claim-${System.nanoTime()}@test.com", relation = ParentRelation.PAI),
        )
        return claimRepository.saveAndFlush(CoachChildClaim(parent = parent))
    }

    @Test
    fun `a pending claim shows in the bell and approving it flags the parent`() {
        val claim = claim()

        mockMvc.get("/api/v1/admin/notifications").andExpect {
            status { isOk() }
            jsonPath("$.coachChildClaims.total") { value(1) }
            jsonPath("$.coachChildClaims.items[0].id") { value(claim.id.toString()) }
            jsonPath("$.coachChildClaims.items[0].parentName") { value("Claim Parent") }
        }

        mockMvc.post("/api/v1/admin/coach-child-claims/${claim.id}/approve").andExpect { status { isNoContent() } }

        assertTrue(parentRepository.findById(claim.parent.id!!).get().coachChildDiscount)
        assertEquals(CoachChildClaimStatus.APPROVED, claimRepository.findById(claim.id!!).get().status)
        mockMvc.get("/api/v1/admin/notifications").andExpect {
            jsonPath("$.coachChildClaims.total") { value(0) }
        }
    }

    @Test
    fun `dismissing a claim leaves the parent unflagged`() {
        val claim = claim()

        mockMvc.post("/api/v1/admin/coach-child-claims/${claim.id}/dismiss").andExpect { status { isNoContent() } }

        assertEquals(false, parentRepository.findById(claim.parent.id!!).get().coachChildDiscount)
        assertEquals(CoachChildClaimStatus.DISMISSED, claimRepository.findById(claim.id!!).get().status)
    }
}
