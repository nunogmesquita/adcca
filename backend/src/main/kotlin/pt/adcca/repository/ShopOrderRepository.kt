package pt.adcca.repository

import jakarta.persistence.LockModeType
import java.time.Instant
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Lock
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.ShopOrder
import pt.adcca.model.ShopPaymentStatus

interface ShopOrderRepository : JpaRepository<ShopOrder, UUID> {

    fun findByAccessToken(accessToken: String): ShopOrder?

    /** Only the id, so the row can then be locked and read fresh with [findByIdForUpdate]. */
    @Query("select o.id from ShopOrder o where o.accessToken = :token")
    fun findIdByAccessToken(@Param("token") token: String): UUID?

    fun findByClientRequestId(clientRequestId: UUID): ShopOrder?

    fun findAllByOrderByCreatedAtDesc(): List<ShopOrder>

    fun findByPaidAtGreaterThanEqualAndPaidAtLessThan(from: Instant, to: Instant): List<ShopOrder>

    /** Holds the row until the transaction ends, so two payments for one order run one at a time. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from ShopOrder o where o.id = :id")
    fun findByIdForUpdate(@Param("id") id: UUID): ShopOrder?

    /** Paid orders nobody has started on, oldest payment first. */
    fun findByPaymentStatusAndStatusOrderByPaidAtAsc(
        paymentStatus: ShopPaymentStatus,
        status: EquipmentOrderStatus,
    ): List<ShopOrder>

    /** Orders the buyer can still pay. */
    @Query(
        """
        select count(o) from ShopOrder o
        where lower(o.buyerEmail) = lower(:email) and o.paymentStatus = pt.adcca.model.ShopPaymentStatus.UNPAID
          and o.status <> pt.adcca.model.EquipmentOrderStatus.CANCELLED and o.expiresAt > :now
        """,
    )
    fun countOpenUnpaid(@Param("email") email: String, @Param("now") now: Instant): Long

    /** Never paid, lapsed before [before] and still holding the buyer's personal data. */
    @Query(
        """
        select o from ShopOrder o
        where o.paymentStatus = pt.adcca.model.ShopPaymentStatus.UNPAID and o.expiresAt < :before
          and o.anonymizedAt is null
        """,
    )
    fun findUnpaidToErase(@Param("before") before: Instant): List<ShopOrder>

    @Query(value = "SELECT nextval('shop_order_number_seq')", nativeQuery = true)
    fun nextNumber(): Long
}
