package pt.adcca.repository

import java.time.Instant
import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.PaymentMethod
import pt.adcca.model.TransactionStatus

interface IfthenpayTransactionRepository : JpaRepository<IfthenpayTransaction, UUID> {

    /** Order ids are unique, so the callback identifies exactly one instrument. */
    fun findByOrderId(orderId: String): IfthenpayTransaction?

    fun findAllByOrderIdIn(orderIds: Collection<String>): List<IfthenpayTransaction>

    /** An invoice accumulates instruments over its life; this returns all of them, any status. */
    fun findAllByInvoiceId(invoiceId: UUID): List<IfthenpayTransaction>

    /** Instruments in [statuses] paid in `[from, to)`; reconciliation checks them against ifthenpay's list. */
    fun findAllByStatusInAndPaidAtGreaterThanEqualAndPaidAtLessThan(
        statuses: Collection<TransactionStatus>,
        from: Instant,
        to: Instant,
    ): List<IfthenpayTransaction>

    fun findAllByInvoiceIdAndStatus(invoiceId: UUID, status: TransactionStatus): List<IfthenpayTransaction>

    fun findAllByShopOrderId(shopOrderId: UUID): List<IfthenpayTransaction>

    fun findAllByShopOrderIdAndStatus(shopOrderId: UUID, status: TransactionStatus): List<IfthenpayTransaction>

    /** What ifthenpay calls the payment; two instruments never share one. */
    fun findFirstByRequestIdAndMethod(requestId: String, method: PaymentMethod): IfthenpayTransaction?

    fun findAllByMethodAndStatusAndCreatedAtBetween(
        method: PaymentMethod,
        status: TransactionStatus,
        from: Instant,
        to: Instant,
    ): List<IfthenpayTransaction>

    /** Allocates the next numeric order id for a new instrument. */
    @Query(value = "SELECT nextval('ifthenpay_order_seq')", nativeQuery = true)
    fun nextOrderId(): Long
}
