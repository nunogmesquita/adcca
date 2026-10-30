package pt.adcca.service

import java.time.Instant
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.CoachChildClaimResponse
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.CoachChildClaim
import pt.adcca.model.CoachChildClaimStatus
import pt.adcca.model.Parent
import pt.adcca.repository.CoachChildClaimRepository

/**
 * The admin review queue for coach-child claims made on the public form. A claim from a parent
 * who already gets the discount (admin flag or active coach match) is not queued, and a parent
 * has at most one open claim.
 */
@Service
class CoachChildClaimService(
    private val claimRepository: CoachChildClaimRepository,
    private val coachChildRule: CoachChildRule,
    private val coachFamilyService: CoachFamilyService,
) {

    @Transactional
    fun record(parent: Parent) {
        if (coachChildRule.applies(parent)) return
        if (claimRepository.existsByParentIdAndStatus(parent.id!!, CoachChildClaimStatus.PENDING)) return
        claimRepository.save(CoachChildClaim(parent = parent))
    }

    @Transactional(readOnly = true)
    fun listPending(): List<CoachChildClaimResponse> =
        claimRepository.findByStatusOrderByCreatedAtDesc(CoachChildClaimStatus.PENDING)
            .filter { it.parent.deletedAt == null }
            .map {
                CoachChildClaimResponse(
                    id = it.id.toString(),
                    parentId = it.parent.id.toString(),
                    parentName = it.parent.name,
                    parentEmail = it.parent.email,
                    parentNif = it.parent.nif,
                    createdAt = it.createdAt?.toString(),
                )
            }

    /**
     * Sets the parent's coach-child flag, so the discount applies to future bills. Naming the coach
     * also links them to the parent's athletes, for reference.
     */
    @Transactional
    fun approve(id: UUID, coachId: UUID? = null) {
        val claim = find(id)
        claim.parent.coachChildDiscount = true
        coachId?.let { coachFamilyService.linkChildrenOf(claim.parent, it) }
        close(claim, CoachChildClaimStatus.APPROVED)
    }

    @Transactional
    fun dismiss(id: UUID) = close(find(id), CoachChildClaimStatus.DISMISSED)

    private fun find(id: UUID): CoachChildClaim =
        claimRepository.findById(id).orElseThrow { NotFoundException(Messages.COACH_CHILD_CLAIM_NOT_FOUND.format(id)) }

    private fun close(claim: CoachChildClaim, status: CoachChildClaimStatus) {
        claim.status = status
        claim.resolvedAt = Instant.now()
        claimRepository.save(claim)
    }
}
