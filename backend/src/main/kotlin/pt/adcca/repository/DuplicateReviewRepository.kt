package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.DuplicateReview
import pt.adcca.model.DuplicateReviewStatus

interface DuplicateReviewRepository : JpaRepository<DuplicateReview, UUID> {

    fun findByStatusOrderByCreatedAtDesc(status: DuplicateReviewStatus): List<DuplicateReview>

    fun countByStatus(status: DuplicateReviewStatus): Long

    fun existsByPairKeyAndStatus(pairKey: String, status: DuplicateReviewStatus): Boolean

    fun findByPairKeyAndStatus(pairKey: String, status: DuplicateReviewStatus): DuplicateReview?
}
