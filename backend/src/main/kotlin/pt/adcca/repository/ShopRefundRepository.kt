package pt.adcca.repository

import java.time.Instant
import java.util.UUID
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.ShopRefund

interface ShopRefundRepository : JpaRepository<ShopRefund, UUID> {
    fun findByOrderIdOrderByCreatedAtAsc(orderId: UUID): List<ShopRefund>

    @EntityGraph(attributePaths = ["order"])
    fun findByRefundedAtIsNullOrderByCreatedAtAsc(): List<ShopRefund>

    @EntityGraph(attributePaths = ["order"])
    fun findByRefundedAtGreaterThanEqualAndRefundedAtLessThan(from: Instant, to: Instant): List<ShopRefund>
}
