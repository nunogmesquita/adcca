package pt.adcca.service

import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.mockito.kotlin.any
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.error.NotFoundException
import pt.adcca.model.CoachChildClaim
import pt.adcca.model.CoachChildClaimStatus
import pt.adcca.model.Parent
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.CoachChildClaimRepository

class CoachChildClaimServiceTest {

    private val claims = mock<CoachChildClaimRepository>()
    private val rule = mock<CoachChildRule>()
    private val service = CoachChildClaimService(claims, rule, mock())

    private val parent = Parent(name = "Rui", email = "rui@test.com", relation = ParentRelation.PAI)
        .also { it.id = UUID.randomUUID() }

    @Test
    fun `a claim from an unmatched parent is queued`() {
        service.record(parent)

        val saved = argumentCaptor<CoachChildClaim>()
        verify(claims).save(saved.capture())
        assertEquals(CoachChildClaimStatus.PENDING, saved.firstValue.status)
        assertEquals(parent, saved.firstValue.parent)
    }

    @Test
    fun `a parent who already gets the discount queues nothing`() {
        whenever(rule.applies(parent)).thenReturn(true)

        service.record(parent)

        verify(claims, never()).save(any<CoachChildClaim>())
    }

    @Test
    fun `a parent with an open claim does not queue another`() {
        whenever(claims.existsByParentIdAndStatus(parent.id!!, CoachChildClaimStatus.PENDING)).thenReturn(true)

        service.record(parent)

        verify(claims, never()).save(any<CoachChildClaim>())
    }

    @Test
    fun `approving sets the parent flag and closes the claim`() {
        val claim = CoachChildClaim(parent = parent).also { it.id = UUID.randomUUID() }
        whenever(claims.findById(claim.id!!)).thenReturn(Optional.of(claim))

        service.approve(claim.id!!)

        assertTrue(parent.coachChildDiscount)
        assertEquals(CoachChildClaimStatus.APPROVED, claim.status)
    }

    @Test
    fun `dismissing leaves the parent flag alone`() {
        val claim = CoachChildClaim(parent = parent).also { it.id = UUID.randomUUID() }
        whenever(claims.findById(claim.id!!)).thenReturn(Optional.of(claim))

        service.dismiss(claim.id!!)

        assertFalse(parent.coachChildDiscount)
        assertEquals(CoachChildClaimStatus.DISMISSED, claim.status)
    }

    @Test
    fun `an unknown claim is not found`() {
        whenever(claims.findById(any())).thenReturn(Optional.empty())

        assertThrows<NotFoundException> { service.approve(UUID.randomUUID()) }
    }
}
