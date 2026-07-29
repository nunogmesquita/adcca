package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import java.util.UUID

interface InvoiceRepository : JpaRepository<Invoice, UUID> {
    fun findByParentId(parentId: UUID): List<Invoice>
    fun findByParentIdAndReferenceMonth(parentId: UUID, referenceMonth: String): Invoice?
    fun findByStatus(status: InvoiceStatus): List<Invoice>
    fun findByReferenceMonth(referenceMonth: String): List<Invoice>
    fun findByStatusAndReferenceMonth(status: InvoiceStatus, referenceMonth: String): List<Invoice>
}
