package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.CoachChildClaim
import pt.adcca.model.CoachChildClaimStatus

interface CoachChildClaimRepository : JpaRepository<CoachChildClaim, UUID> {

    fun findByStatusOrderByCreatedAtDesc(status: CoachChildClaimStatus): List<CoachChildClaim>

    fun existsByParentIdAndStatus(parentId: UUID, status: CoachChildClaimStatus): Boolean
}
