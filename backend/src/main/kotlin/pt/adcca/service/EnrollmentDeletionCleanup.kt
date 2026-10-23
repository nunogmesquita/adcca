package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.repository.FeeSuspensionRepository
import pt.adcca.repository.InvoiceLineItemRepository

/**
 * Settles what still points at enrollments about to be deleted: their billed lines (see
 * [InvoiceAdjustmentService.removeChargesBeforeDeletion]) and their fee suspensions. Done first, so
 * the admin gets a clear answer instead of a failed commit on a foreign key.
 */
@Service
class EnrollmentDeletionCleanup(
    private val invoiceLineItemRepository: InvoiceLineItemRepository,
    private val feeSuspensionRepository: FeeSuspensionRepository,
    private val invoiceAdjustmentService: InvoiceAdjustmentService,
) {

    @Transactional
    fun settle(enrollmentIds: List<UUID>) {
        invoiceAdjustmentService.removeChargesBeforeDeletion(
            enrollmentIds.flatMap { invoiceLineItemRepository.findByEnrollmentId(it) },
        )
        feeSuspensionRepository.deleteByEnrollmentIdIn(enrollmentIds)
    }
}
