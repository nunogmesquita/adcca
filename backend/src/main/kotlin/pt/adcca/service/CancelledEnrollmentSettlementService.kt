package pt.adcca.service

import java.time.Clock
import java.time.YearMonth
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.InvoiceAdjustment
import pt.adcca.controller.dto.InvoiceAdjustmentAction
import pt.adcca.controller.dto.InvoiceAdjustmentResult
import pt.adcca.controller.dto.InvoiceToSettle
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.InvoiceLineItemRepository

/**
 * Settles the invoices of an enrollment that was cancelled without anyone deciding what happens to
 * what it was already billed (a parent removing an activity, for instance): lists the invoices that
 * still carry its charges and applies the admin's decision for each.
 */
@Service
class CancelledEnrollmentSettlementService(
    private val enrollmentRepository: EnrollmentRepository,
    private val invoiceLineItemRepository: InvoiceLineItemRepository,
    private val invoiceAdjustmentService: InvoiceAdjustmentService,
    private val clock: Clock,
) {

    /**
     * The invoices of [enrollment] that are not cancelled and are for the month of the cancellation
     * or later: what the athlete no longer attends but is still billed for.
     */
    @Transactional(readOnly = true)
    fun invoicesToSettle(enrollment: Enrollment): List<Invoice> {
        val cancelledAt = enrollment.cancelledAt ?: return emptyList()
        return invoicesFrom(enrollment, YearMonth.from(cancelledAt.atZone(CalendarRules.LISBON)).toString())
    }

    /** The not-cancelled invoices of [enrollment] for [fromMonth] (yyyy-MM) or later, oldest first. */
    @Transactional(readOnly = true)
    fun invoicesFrom(enrollment: Enrollment, fromMonth: String): List<Invoice> =
        invoiceLineItemRepository.findInvoicesForEnrollment(enrollment.id!!)
            .filter { it.status != InvoiceStatus.CANCELLED && it.referenceMonth >= fromMonth }
            .sortedBy { it.referenceMonth }

    /** What to decide before cancelling [enrollment]: its issued invoices from this month on. */
    @Transactional(readOnly = true)
    fun fromThisMonth(enrollment: Enrollment): List<InvoiceToSettle> =
        describe(enrollment, invoicesFrom(enrollment, YearMonth.now(clock).toString()))

    /** Cancelled enrollments of [season] that still have invoices to settle. */
    @Transactional(readOnly = true)
    fun awaitingSettlement(season: String): List<Enrollment> =
        enrollmentRepository.findCancelledAwaitingSettlement(season).filter { invoicesToSettle(it).isNotEmpty() }

    @Transactional(readOnly = true)
    fun pending(enrollmentId: UUID): List<InvoiceToSettle> {
        val enrollment = cancelledEnrollment(enrollmentId)
        return describe(enrollment, invoicesToSettle(enrollment))
    }

    /** What [enrollment] is billed on each of [invoices], and the decisions the admin may take. */
    fun describe(enrollment: Enrollment, invoices: List<Invoice>): List<InvoiceToSettle> =
        invoices.map { invoice ->
            val paid = invoice.status == InvoiceStatus.PAID
            InvoiceToSettle(
                invoiceId = invoice.id.toString(),
                referenceMonth = invoice.referenceMonth,
                status = invoice.status.name,
                enrollmentAmount = invoice.lineItems
                    .filter { it.enrollment?.id == enrollment.id }
                    .fold(java.math.BigDecimal.ZERO) { sum, line -> sum + line.netAmount },
                allowedActions = if (paid) PAID_ACTIONS else UNPAID_ACTIONS,
            )
        }

    /** Applies [adjustments] (invoices not named stay as they are) and closes the settlement. */
    @Transactional
    fun settle(enrollmentId: UUID, adjustments: List<InvoiceAdjustment>): List<InvoiceAdjustmentResult> {
        // Locked, and refused once settled: a second click or tab would otherwise credit a paid invoice again.
        val enrollment = enrollmentRepository.findByIdForUpdate(enrollmentId)
            ?: throw NotFoundException(Messages.ENROLLMENT_NOT_FOUND.format(enrollmentId))
        if (enrollment.status != EnrollmentStatus.CANCELLED) {
            throw BadRequestException(
                Messages.ENROLLMENT_NOT_CANCELLED,
            )
        }
        if (enrollment.billingSettledAt != null) throw ConflictException(Messages.ENROLLMENT_ALREADY_SETTLED)
        val results = invoiceAdjustmentService.applyForCancelledEnrollment(enrollment, adjustments)
        enrollment.billingSettledAt = clock.instant()
        enrollmentRepository.save(enrollment)
        return results
    }

    private fun cancelledEnrollment(enrollmentId: UUID): Enrollment {
        val enrollment = enrollmentRepository.findById(enrollmentId)
            .orElseThrow { NotFoundException(Messages.ENROLLMENT_NOT_FOUND.format(enrollmentId)) }
        if (enrollment.status != EnrollmentStatus.CANCELLED) {
            throw BadRequestException(Messages.ENROLLMENT_NOT_CANCELLED)
        }
        return enrollment
    }

    private companion object {
        val UNPAID_ACTIONS = listOf(
            InvoiceAdjustmentAction.KEEP,
            InvoiceAdjustmentAction.DISABLE,
            InvoiceAdjustmentAction.CHANGE_VALUE,
        )
        val PAID_ACTIONS = listOf(InvoiceAdjustmentAction.KEEP, InvoiceAdjustmentAction.CREDIT)
    }
}
