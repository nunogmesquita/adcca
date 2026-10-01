package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.IfthenpayTransaction

interface IfthenpayTransactionRepository : JpaRepository<IfthenpayTransaction, UUID> {
    fun findByInvoiceId(invoiceId: UUID): IfthenpayTransaction?
    fun findByOrderId(orderId: String): IfthenpayTransaction?
}
