package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.DuplicateReview
import pt.adcca.model.DuplicateReviewStatus
import java.util.UUID

interface DuplicateReviewRepository : JpaRepository<DuplicateReview, UUID> {

    fun findByStatusOrderByCreatedAtDesc(status: DuplicateReviewStatus): List<DuplicateReview>

    fun countByStatus(status: DuplicateReviewStatus): Long

    fun existsByPairKeyAndStatus(pairKey: String, status: DuplicateReviewStatus): Boolean

    fun findByPairKeyAndStatus(pairKey: String, status: DuplicateReviewStatus): DuplicateReview?
}
