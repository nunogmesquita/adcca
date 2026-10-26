package pt.adcca.service

import java.util.UUID
import org.slf4j.LoggerFactory
import org.springframework.dao.DataIntegrityViolationException
import org.springframework.stereotype.Service
import pt.adcca.controller.dto.BulkDeleteFailure
import pt.adcca.controller.dto.BulkDeleteResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException

/**
 * Deletes rows one by one, each in its own transaction (so [delete] must be a transactional call
 * on another bean), so a row that cannot go does not keep the others. Parents hear once about the
 * invoices the whole batch cancelled.
 */
@Service
class BulkDeleter(private val cancelledInvoiceNotices: CancelledInvoiceNotices) {

    private val log = LoggerFactory.getLogger(BulkDeleter::class.java)

    fun deleteAll(ids: List<UUID>, delete: (UUID) -> Unit): BulkDeleteResponse = cancelledInvoiceNotices.batch {
        val deleted = mutableListOf<UUID>()
        val failed = mutableListOf<BulkDeleteFailure>()
        ids.distinct().forEach { id ->
            try {
                delete(id)
                deleted += id
            } catch (e: NotFoundException) {
                failed += BulkDeleteFailure(id, e.message ?: Messages.BULK_DELETE_FAILED)
            } catch (e: BadRequestException) {
                failed += BulkDeleteFailure(id, e.message ?: Messages.BULK_DELETE_FAILED)
            } catch (e: ConflictException) {
                failed += BulkDeleteFailure(id, e.message ?: Messages.BULK_DELETE_FAILED)
            } catch (e: DataIntegrityViolationException) {
                log.warn("Bulk delete of {} hit a constraint: {}", id, e.mostSpecificCause.message)
                failed += BulkDeleteFailure(id, Messages.DATA_CONFLICT)
            }
        }
        BulkDeleteResponse(deleted, failed)
    }
}
