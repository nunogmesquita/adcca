package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.IfthenpayTransaction
import java.util.UUID

interface IfthenpayTransactionRepository : JpaRepository<IfthenpayTransaction, UUID> {
    fun findByInvoiceId(invoiceId: UUID): IfthenpayTransaction?
    fun findByOrderId(orderId: String): IfthenpayTransaction?
}
