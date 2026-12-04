package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.BatchRunResponse
import pt.adcca.controller.dto.GenerateInvoiceRequest
import pt.adcca.controller.dto.InvoiceDetailResponse
import pt.adcca.controller.dto.InvoiceLineItemResponse
import pt.adcca.controller.dto.InvoiceResponse
import pt.adcca.controller.dto.PaymentInstrumentResponse
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.IfthenpayTransaction
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.IfthenpayTransactionRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.service.InvoiceCancellationService
import pt.adcca.service.InvoiceGenerationService
import pt.adcca.service.PaymentAttachmentService
import pt.adcca.service.PaymentNoticeService
import pt.adcca.service.PaymentReminderService
import pt.adcca.service.ReminderResult

@RestController
@RequestMapping("/api/v1/admin/invoices")
@Transactional(readOnly = true)
@PreAuthorize("hasRole('ADMIN')")
class InvoiceController(
    private val invoiceRepository: InvoiceRepository,
    private val invoiceGenerationService: InvoiceGenerationService,
    private val paymentReminderService: PaymentReminderService,
    private val invoiceCancellationService: InvoiceCancellationService,
    private val manualPaymentService: pt.adcca.service.ManualPaymentService,
    private val paymentNoticeService: PaymentNoticeService,
    private val transactionRepository: IfthenpayTransactionRepository,
    private val attachments: PaymentAttachmentService,
    private val invoiceScheduler: pt.adcca.service.InvoiceScheduler,
    private val lineItemRepository: pt.adcca.repository.InvoiceLineItemRepository,
) {

    @GetMapping
    fun listInvoices(
        @RequestParam(required = false) parentId: UUID?,
        @RequestParam(required = false) month: String?,
        @RequestParam(required = false) status: String?,
    ): List<InvoiceResponse> {
        val invoices = when {
            parentId != null -> invoiceRepository.findByParentId(parentId)
            month != null && status != null ->
                invoiceRepository.findByStatusAndReferenceMonth(InvoiceStatus.valueOf(status), month)
            month != null -> invoiceRepository.findByReferenceMonth(month)
            status != null -> invoiceRepository.findByStatus(InvoiceStatus.valueOf(status))
            else -> invoiceRepository.findAll()
        }
        val ids = invoices.mapNotNull { it.id }
        val counts = attachments.counts(EntityType.INVOICE, ids)
        val ferias = if (ids.isEmpty()) {
            emptyMap()
        } else {
            lineItemRepository.feriasEditionNames(ids).associate { (it[0] as UUID) to (it[1] as String) }
        }
        return invoices.map { it.toResponse(counts[it.id] ?: 0, ferias[it.id]) }
    }

    @GetMapping("/{id}")
    fun getInvoice(@PathVariable id: UUID): InvoiceDetailResponse {
        val invoice = invoiceRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.INVOICE_NOT_FOUND.format(id)) }
        return invoice.toDetailResponse()
    }

    @PostMapping("/{id}/resend")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    fun resendEmail(@PathVariable id: UUID) {
        val invoice = invoiceRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.INVOICE_NOT_FOUND.format(id)) }
        paymentNoticeService.sendPaymentEmail(invoice)
    }

    /** Manually sends a payment reminder for a single unpaid invoice. */
    @PostMapping("/{id}/remind")
    // Each reminder commits on its own; the class default (read-only) made every write fail.
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.NOT_SUPPORTED)
    fun remindInvoice(@PathVariable id: UUID): ReminderResult =
        paymentReminderService.sendReminderForInvoice(id)

    /** Manually sends payment reminders to every parent with an unpaid (SENT / OVERDUE) invoice. */
    @PostMapping("/remind")
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.NOT_SUPPORTED)
    fun remindAllUnpaid(): ReminderResult =
        paymentReminderService.sendRemindersForAllUnpaid()

    /** Cancels/voids a non-paid invoice (DRAFT/SENT/OVERDUE), restoring applied credit. */
    @PostMapping("/{id}/cancel")
    @Transactional // the class default is read-only, which silently dropped the cancellation
    fun cancelInvoice(@PathVariable id: UUID): InvoiceDetailResponse =
        invoiceCancellationService.cancel(id).toDetailResponse()

    /** Records a payment made by hand: the unpaid invoice becomes PAID and its receipt is sent. */
    @PostMapping("/{id}/mark-paid")
    @Transactional
    fun markPaid(@PathVariable id: UUID): InvoiceDetailResponse =
        manualPaymentService.markPaid(id).toDetailResponse()

    /**
     * Runs the month's invoice pass now, as the 08:00 job does: from the payment day on it issues the
     * invoices still missing and delivers any left in DRAFT. Nothing happens before the payment day.
     */
    @PostMapping("/run-batch")
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.NOT_SUPPORTED)
    fun runBatch(): BatchRunResponse {
        val result = invoiceScheduler.runForDate(java.time.LocalDate.now(pt.adcca.config.BusinessTime.ZONE_ID))
        return BatchRunResponse(ran = result != null, generated = result?.generated ?: 0, errors = result?.errors ?: 0)
    }

    @PostMapping("/generate")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    fun generateInvoice(@Valid @RequestBody request: GenerateInvoiceRequest): InvoiceDetailResponse? {
        val invoice = invoiceGenerationService.generateForParent(
            parentId = UUID.fromString(request.parentId),
            referenceMonth = request.referenceMonth,
        )
        return invoice?.toDetailResponse()
    }

    private fun Invoice.toResponse(attachmentCount: Int, feriasEdition: String?) = InvoiceResponse(
        id = id.toString(),
        parentId = parent.id.toString(),
        parentName = parent.name,
        parentEmail = parent.email,
        referenceMonth = referenceMonth,
        grossAmount = grossAmount,
        creditApplied = creditApplied,
        netAmount = netAmount,
        status = status.name,
        payLinkUrl = payLinkUrl,
        dueDate = dueDate?.toString(),
        paymentNoteNumber = paymentNoteNumber,
        sentAt = sentAt?.toString(),
        paidAt = paidAt?.toString(),
        createdAt = createdAt?.toString(),
        attachmentCount = attachmentCount,
        feriasEdition = feriasEdition,
    )

    private fun Invoice.toDetailResponse() = InvoiceDetailResponse(
        id = id.toString(),
        parentId = parent.id.toString(),
        parentName = parent.name,
        parentEmail = parent.email,
        referenceMonth = referenceMonth,
        grossAmount = grossAmount,
        creditApplied = creditApplied,
        netAmount = netAmount,
        status = status.name,
        payLinkUrl = payLinkUrl,
        dueDate = dueDate?.toString(),
        paymentNoteNumber = paymentNoteNumber,
        sentAt = sentAt?.toString(),
        paidAt = paidAt?.toString(),
        createdAt = createdAt?.toString(),
        attachmentCount = attachments.counts(EntityType.INVOICE, listOf(id!!))[id] ?: 0,
        lineItems = lineItems.map {
            InvoiceLineItemResponse(
                id = it.id?.toString(),
                description = it.description,
                amount = it.netAmount,
                type = it.type.name,
            )
        },
        payments = transactionRepository.findAllByInvoiceId(id!!)
            .sortedByDescending { it.createdAt }
            .map { it.toResponse() },
    )

    private fun IfthenpayTransaction.toResponse() = PaymentInstrumentResponse(
        orderId = orderId,
        method = method.name,
        status = status.name,
        amount = amount,
        entity = entity,
        reference = reference,
        payLinkUrl = payLinkUrl,
        expiresAt = expiresAt?.toString(),
        paidAt = paidAt?.toString(),
    )
}
