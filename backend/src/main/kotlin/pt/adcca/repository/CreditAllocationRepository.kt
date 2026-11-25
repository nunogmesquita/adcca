package pt.adcca.repository

import java.util.UUID
import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.CreditAllocation

interface CreditAllocationRepository : JpaRepository<CreditAllocation, UUID> {
    fun findByInvoiceIdOrderByCreatedAtDesc(invoiceId: UUID): List<CreditAllocation>
}
