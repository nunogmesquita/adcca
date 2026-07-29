package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.InvoiceLineItem
import java.util.UUID

interface InvoiceLineItemRepository : JpaRepository<InvoiceLineItem, UUID> {
    fun findByInvoiceId(invoiceId: UUID): List<InvoiceLineItem>
    fun findByEnrollmentId(enrollmentId: UUID): List<InvoiceLineItem>
}
