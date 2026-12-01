package pt.adcca.service

import java.math.BigDecimal
import java.time.Clock
import java.time.LocalDate
import java.util.UUID
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.BusinessTime
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.FeriasDesportivasEnrollment
import pt.adcca.model.FeriasDesportivasEnrollmentStatus
import pt.adcca.model.CampRefund
import pt.adcca.model.CampRefundSource
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.LineItemType
import pt.adcca.repository.FeriasDesportivasEnrollmentRepository
import pt.adcca.repository.CampRefundRepository
import pt.adcca.repository.InvoiceLineItemRepository
import pt.adcca.repository.InvoiceRepository

/** Days between a booking and its payment deadline when the edition starts sooner than that. */
private const val MIN_DAYS_TO_PAY = 3L

/** What a change to a booking would do to its payments. */
data class FeriasPaymentPreview(
    val oldTotal: BigDecimal,
    val newTotal: BigDecimal,
    /** Already paid. */
    val paid: BigDecimal,
    /** On the unpaid invoice now, and after the change. */
    val unpaidBefore: BigDecimal,
    val unpaidAfter: BigDecimal,
    /** Asked for on a new invoice (days added after paying). */
    val newInvoice: BigDecimal,
    /** Owed back by hand. */
    val refund: BigDecimal,
)

enum class FeriasPaymentStatus { UNBILLED, UNPAID, PARTIAL, PAID }

data class FeriasPaymentSummary(
    val status: FeriasPaymentStatus,
    val paid: BigDecimal,
    val due: BigDecimal,
    val refundPending: BigDecimal,
    /** What billing hasn't caught up with yet (a failed billing): to charge if above 0, to refund if below. */
    val toSettle: BigDecimal = BigDecimal.ZERO,
)

/** A booking whose invoices don't match what it costs, because billing it failed. */
data class FeriasBillingGap(val booking: FeriasDesportivasEnrollment, val toSettle: BigDecimal)

/** What billing a booking did. */
data class FeriasBillingOutcome(
    /** The unpaid invoice now asking for payment, when there is one. */
    val invoiceToPay: Invoice?,
    /** Money owed back by hand, when the booking now costs less than what was paid. */
    val refund: BigDecimal,
    /** The invoice's payment data (references, note), for the parent's email. */
    val notice: PaymentNotice? = null,
)

/**
 * Bills Férias bookings on their own, apart from the monthly invoice: as soon as a booking is
 * confirmed it gets an invoice, due on the edition's first day (or a few days on, for a late
 * booking). When the booking changes, only the difference with what it was billed is charged or
 * given back:
 * - more to pay: the booking's unpaid invoice grows, or a new invoice asks for the difference;
 * - less to pay: the unpaid invoice shrinks (cancelled quietly at zero) and anything already paid
 *   is owed back as a refund the club makes by hand. Férias never use or create account credit.
 */
@Service
class FeriasBillingService(
    private val enrollmentRepository: FeriasDesportivasEnrollmentRepository,
    private val invoiceLineItemRepository: InvoiceLineItemRepository,
    private val invoiceRepository: InvoiceRepository,
    private val refundRepository: CampRefundRepository,
    private val invoiceRecalculator: InvoiceRecalculator,
    private val invoiceCancellationService: InvoiceCancellationService,
    private val invoiceDeliveryService: InvoiceDeliveryService,
    private val paymentNoticeService: PaymentNoticeService,
    private val clock: Clock = Clock.system(BusinessTime.ZONE_ID),
) {

    private val log = LoggerFactory.getLogger(FeriasBillingService::class.java)

    /** What the booking should cost now: nothing while it waits or once it is cancelled. */
    fun target(booking: FeriasDesportivasEnrollment): BigDecimal =
        if (booking.waitlisted || booking.status == FeriasDesportivasEnrollmentStatus.CANCELLED) {
            BigDecimal.ZERO
        } else {
            booking.totalAmount
        }

    /** The booking's charges on invoices that still count (not cancelled). */
    fun liveLines(bookingId: UUID): List<InvoiceLineItem> =
        invoiceLineItemRepository.findByFeriasDesportivasEnrollmentId(bookingId)
            .filter { it.invoice.status != InvoiceStatus.CANCELLED }

    /**
     * What changing the booking's cost from what it is billed to [newTotal] would do, without doing
     * it: the same rules as [bill] (unpaid invoice first, then a new invoice or a refund).
     */
    @Transactional(readOnly = true)
    fun preview(booking: FeriasDesportivasEnrollment, newTotal: BigDecimal): FeriasPaymentPreview {
        val lines = liveLines(booking.id!!)
        val reductions = reductionRefunds(booking.id!!)
        val paid = lines.filter { it.invoice.status == InvoiceStatus.PAID }.sumOf { it.netAmount }
        val unpaid = lines.filter { isUnpaid(it.invoice) }.sumOf { it.netAmount }
        val owedBack = reductions.filter { it.refundedAt == null }.sumOf { it.amount }
        val rawDelta = newTotal.subtract(paid.subtract(reductions.sumOf { it.amount })).subtract(unpaid)
        // A day put back while its refund is still to make takes the refund back first.
        val delta = if (rawDelta.signum() > 0) rawDelta.subtract(rawDelta.min(owedBack)) else rawDelta
        val unpaidAfter = if (delta.signum() >= 0) {
            if (unpaid.signum() > 0 || paid.signum() == 0) unpaid.add(delta) else unpaid
        } else {
            unpaid.add(delta).max(BigDecimal.ZERO)
        }
        val newInvoice = if (delta.signum() > 0 && unpaid.signum() == 0 && paid.signum() > 0) delta else BigDecimal.ZERO
        val refund = if (delta.signum() < 0) delta.negate().subtract(unpaid).max(BigDecimal.ZERO) else BigDecimal.ZERO
        return FeriasPaymentPreview(
            oldTotal = booking.totalAmount,
            newTotal = newTotal,
            paid = paid,
            unpaidBefore = unpaid,
            unpaidAfter = unpaidAfter,
            newInvoice = newInvoice,
            refund = refund,
        )
    }

    /** What the booking's family has paid and still owes for it. */
    @Transactional(readOnly = true)
    fun summary(booking: FeriasDesportivasEnrollment): FeriasPaymentSummary {
        val bookingId = booking.id!!
        val lines = liveLines(bookingId)
        val paid = lines.filter { it.invoice.status == InvoiceStatus.PAID }.sumOf { it.netAmount }
        val due = lines.filter { isUnpaid(it.invoice) }.sumOf { it.netAmount }
        val refunds = refundRepository.findByFeriasEnrollmentId(bookingId)
        val refundPending = refunds.filter { it.refundedAt == null }.sumOf { it.amount }
        val reductions = refunds.filter { it.source == CampRefundSource.REDUCTION }.sumOf { it.amount }
        val toSettle = target(booking).subtract(lines.sumOf { it.netAmount }.subtract(reductions))
        val status = when {
            lines.isEmpty() -> FeriasPaymentStatus.UNBILLED
            due.signum() == 0 -> FeriasPaymentStatus.PAID
            paid.signum() > 0 -> FeriasPaymentStatus.PARTIAL
            else -> FeriasPaymentStatus.UNPAID
        }
        return FeriasPaymentSummary(status, paid, due, refundPending, toSettle)
    }

    /**
     * Bookings whose billing failed: what they cost differs from what is billed (less refunds for
     * cheaper bookings). The admin bills them again from the bell; they clear once billed.
     */
    @Transactional(readOnly = true)
    fun gaps(): List<FeriasBillingGap> {
        val billed = invoiceLineItemRepository.feriasBilledByBooking().associate { (id, sum) ->
            id as UUID to sum as BigDecimal
        }
        val refunded = refundRepository.feriasReductionsByBooking().associate { (id, sum) ->
            id as UUID to sum as BigDecimal
        }
        return enrollmentRepository.findAll().mapNotNull { booking ->
            val net = (billed[booking.id] ?: BigDecimal.ZERO).subtract(refunded[booking.id] ?: BigDecimal.ZERO)
            val gap = target(booking).subtract(net)
            if (gap.signum() == 0) null else FeriasBillingGap(booking, gap)
        }
    }

    /** Whether money was ever owed back for the booking (made or not). */
    @Transactional(readOnly = true)
    fun hasRefunds(bookingId: UUID): Boolean = refundRepository.findByFeriasEnrollmentId(bookingId).isNotEmpty()

    /** Refunds still to make, oldest first; only [editionId]'s when given. */
    @Transactional(readOnly = true)
    fun pendingRefunds(editionId: UUID? = null): List<CampRefund> =
        refundRepository.findByRefundedAtIsNullOrderByCreatedAtAsc()
            .filter { refund ->
                val booking = refund.feriasEnrollment
                booking != null && (editionId == null || booking.edition.id == editionId)
            }

    /** The club refunded it by hand. */
    @Transactional
    fun markRefunded(refundId: UUID, by: String): CampRefund {
        val refund = refundRepository.findById(refundId)
            .orElseThrow { NotFoundException(Messages.FERIAS_REFUND_NOT_FOUND.format(refundId)) }
        if (refund.refundedAt == null) {
            refund.refundedAt = clock.instant()
            refund.refundedBy = by
        }
        return refundRepository.save(refund)
    }

    /**
     * Bills siblings booked together on one form: their first charges go on one invoice, one line
     * per child, so the family pays once. A booking already billed is billed on its own.
     */
    @Transactional
    fun billTogether(bookingIds: List<UUID>): Map<UUID, FeriasBillingOutcome?> {
        val bookings = bookingIds.mapNotNull { enrollmentRepository.findByIdForUpdate(it) }
        val fresh = bookings.filter { liveLines(it.id!!).isEmpty() && target(it).signum() > 0 }
        if (fresh.size < 2) return bookingIds.associateWith(::bill)
        val first = fresh.first()
        val total = fresh.sumOf(::target)
        val invoice = Invoice(
            parent = first.parent,
            referenceMonth = first.billingMonth,
            grossAmount = total,
            netAmount = total,
            offCycle = true,
        )
        fresh.forEach { booking ->
            invoice.lineItems.add(
                InvoiceLineItem(
                    invoice = invoice,
                    feriasDesportivasEnrollment = booking,
                    description = describe(booking, supplement = false),
                    amount = target(booking),
                    type = LineItemType.FERIAS_DESPORTIVAS,
                    athleteId = booking.athlete?.id,
                    season = booking.edition.season,
                ),
            )
            booking.status = FeriasDesportivasEnrollmentStatus.INVOICED
            enrollmentRepository.save(booking)
        }
        val saved = invoiceRepository.save(invoice)
        val notice = invoiceDeliveryService.issue(saved, fresh.minOf(::dueDate))
        log.info("Férias invoice {} of {} for siblings {}", saved.id, total, fresh.map { it.id })
        val together = FeriasBillingOutcome(saved, BigDecimal.ZERO, notice)
        return bookingIds.associateWith { id ->
            if (fresh.any { it.id == id }) together else bill(id)
        }
    }

    /** Brings what the booking is billed in line with what it costs now. */
    @Transactional
    fun bill(bookingId: UUID): FeriasBillingOutcome {
        val booking = enrollmentRepository.findByIdForUpdate(bookingId)
            ?: return FeriasBillingOutcome(null, BigDecimal.ZERO)
        val lines = liveLines(bookingId)
        val reductions = reductionRefunds(bookingId)
        val billed = lines.sumOf { it.netAmount }.subtract(reductions.sumOf { it.amount })
        var delta = target(booking).subtract(billed)
        if (delta.signum() > 0) delta = takeBackRefunds(reductions, delta)
        val outcome = when {
            delta.signum() > 0 -> charge(booking, lines, delta)
            delta.signum() < 0 -> giveBack(booking, lines, delta.negate())
            else -> lines.map { it.invoice }.firstOrNull(::isUnpaid)
                .let { FeriasBillingOutcome(it, BigDecimal.ZERO, it?.let(paymentNoticeService::prepare)) }
        }
        if (booking.status == FeriasDesportivasEnrollmentStatus.PENDING && liveLines(bookingId).isNotEmpty()) {
            booking.status = FeriasDesportivasEnrollmentStatus.INVOICED
            enrollmentRepository.save(booking)
        }
        return outcome
    }

    /**
     * Refunds owed for a cheaper booking, made or not: that money no longer counts as billed. A
     * payment on a dead reference never reached a line, so it doesn't count here.
     */
    private fun reductionRefunds(bookingId: UUID) =
        refundRepository.findByFeriasEnrollmentId(bookingId).filter { it.source == CampRefundSource.REDUCTION }

    /** Lowers refunds still to make by up to [amount], newest first; returns what is left to charge. */
    private fun takeBackRefunds(reductions: List<CampRefund>, amount: BigDecimal): BigDecimal {
        var remaining = amount
        reductions.filter { it.refundedAt == null }.sortedByDescending { it.createdAt }.forEach { refund ->
            if (remaining.signum() == 0) return@forEach
            val cut = remaining.min(refund.amount)
            remaining = remaining.subtract(cut)
            if (cut.compareTo(refund.amount) == 0) {
                refundRepository.delete(refund)
            } else {
                refund.amount = refund.amount.subtract(cut)
                refundRepository.save(refund)
            }
            log.info("Férias refund {} lowered by {}: the days came back before it was made", refund.id, cut)
        }
        return remaining
    }

    private fun charge(
        booking: FeriasDesportivasEnrollment,
        lines: List<InvoiceLineItem>,
        amount: BigDecimal,
    ): FeriasBillingOutcome {
        val unpaidLine = lines.firstOrNull { isUnpaid(it.invoice) }
        if (unpaidLine != null) {
            unpaidLine.amount = unpaidLine.amount.add(amount)
            return reissue(unpaidLine.invoice, booking)
        }
        val invoice = Invoice(
            parent = booking.parent,
            referenceMonth = booking.billingMonth,
            grossAmount = amount,
            netAmount = amount,
            offCycle = true,
        )
        invoice.lineItems.add(
            InvoiceLineItem(
                invoice = invoice,
                feriasDesportivasEnrollment = booking,
                description = describe(booking, supplement = lines.isNotEmpty()),
                amount = amount,
                type = LineItemType.FERIAS_DESPORTIVAS,
                athleteId = booking.athlete?.id,
                season = booking.edition.season,
            ),
        )
        val saved = invoiceRepository.save(invoice)
        log.info("Férias invoice {} of {} for booking {}", saved.id, amount, booking.id)
        return FeriasBillingOutcome(saved, BigDecimal.ZERO, invoiceDeliveryService.issue(saved, dueDate(booking)))
    }

    private fun giveBack(
        booking: FeriasDesportivasEnrollment,
        lines: List<InvoiceLineItem>,
        amount: BigDecimal,
    ): FeriasBillingOutcome {
        var remaining = amount
        var stillToPay: FeriasBillingOutcome? = null
        lines.filter { isUnpaid(it.invoice) }.forEach { line ->
            val cut = remaining.min(line.netAmount)
            if (cut.signum() == 0) return@forEach
            line.amount = line.amount.subtract(cut)
            remaining = remaining.subtract(cut)
            val invoice = line.invoice
            invoiceRecalculator.recompute(invoice)
            if (invoice.grossAmount.signum() == 0) {
                invoiceRepository.saveAndFlush(invoice)
                // The parent hears about it in the Férias email, not as a separate "fatura anulada".
                invoiceCancellationService.cancel(invoice.id!!, notify = false)
            } else {
                stillToPay = reissue(invoice, booking)
            }
        }
        if (remaining.signum() > 0) {
            refundRepository.save(
                CampRefund(
                    feriasEnrollment = booking,
                    source = CampRefundSource.REDUCTION,
                    amount = remaining,
                    reason = refundReason(booking),
                ),
            )
            log.info("Férias booking {} owes {} back by hand", booking.id, remaining)
        }
        return FeriasBillingOutcome(stillToPay?.invoiceToPay, remaining, stillToPay?.notice)
    }

    /** The invoice changed amount: new references and the deadline worked out again. */
    private fun reissue(invoice: Invoice, booking: FeriasDesportivasEnrollment): FeriasBillingOutcome {
        invoiceRecalculator.recompute(invoice)
        invoiceRecalculator.expirePaymentLink(invoice)
        invoiceRepository.saveAndFlush(invoice)
        return FeriasBillingOutcome(invoice, BigDecimal.ZERO, invoiceDeliveryService.issue(invoice, dueDate(booking)))
    }

    /** The edition's first day, but never less than a few days away. */
    fun dueDate(booking: FeriasDesportivasEnrollment): LocalDate =
        maxOf(booking.edition.startDate, LocalDate.now(clock).plusDays(MIN_DAYS_TO_PAY))

    private fun isUnpaid(invoice: Invoice) =
        invoice.status == InvoiceStatus.DRAFT || invoice.status == InvoiceStatus.SENT ||
            invoice.status == InvoiceStatus.OVERDUE

    private fun describe(booking: FeriasDesportivasEnrollment, supplement: Boolean): String {
        val base = "Férias Desportivas ${booking.edition.name} - ${booking.childName}"
        return if (supplement) "$base (dias acrescentados)" else base
    }

    private fun refundReason(booking: FeriasDesportivasEnrollment): String =
        if (booking.status == FeriasDesportivasEnrollmentStatus.CANCELLED) {
            "Inscrição cancelada depois de paga"
        } else {
            "Inscrição alterada depois de paga"
        }
}
