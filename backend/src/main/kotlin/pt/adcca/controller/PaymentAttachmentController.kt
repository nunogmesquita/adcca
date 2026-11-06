package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.AttachmentUploadRequest
import pt.adcca.controller.dto.DocumentResponse
import pt.adcca.controller.dto.UploadUrlResponse
import pt.adcca.model.enums.EntityType
import pt.adcca.service.PaymentAttachmentService

/** The invoice files of a financial entry and of a parent invoice. Admin only, like all finances. */
@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
class PaymentAttachmentController(
    private val attachments: PaymentAttachmentService,
) {

    @GetMapping("/financial/entries/{id}/attachments")
    fun listForEntry(@PathVariable id: UUID): List<DocumentResponse> =
        attachments.list(EntityType.FINANCIAL_ENTRY, id)

    @PostMapping("/financial/entries/{id}/attachments/upload-url")
    fun requestEntryUpload(
        @PathVariable id: UUID,
        @Valid @RequestBody request: AttachmentUploadRequest,
    ): UploadUrlResponse = attachments.requestUpload(EntityType.FINANCIAL_ENTRY, id, request)

    @PostMapping("/financial/entries/{id}/attachments/{documentId}/confirm")
    fun confirmEntryUpload(@PathVariable id: UUID, @PathVariable documentId: UUID): DocumentResponse =
        attachments.confirmUpload(EntityType.FINANCIAL_ENTRY, id, documentId)

    @DeleteMapping("/financial/entries/{id}/attachments/{documentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun deleteEntryAttachment(@PathVariable id: UUID, @PathVariable documentId: UUID) =
        attachments.delete(EntityType.FINANCIAL_ENTRY, id, documentId)

    @GetMapping("/invoices/{id}/attachments")
    fun listForInvoice(@PathVariable id: UUID): List<DocumentResponse> =
        attachments.list(EntityType.INVOICE, id)

    @PostMapping("/invoices/{id}/attachments/upload-url")
    fun requestInvoiceUpload(
        @PathVariable id: UUID,
        @Valid @RequestBody request: AttachmentUploadRequest,
    ): UploadUrlResponse = attachments.requestUpload(EntityType.INVOICE, id, request)

    @PostMapping("/invoices/{id}/attachments/{documentId}/confirm")
    fun confirmInvoiceUpload(@PathVariable id: UUID, @PathVariable documentId: UUID): DocumentResponse =
        attachments.confirmUpload(EntityType.INVOICE, id, documentId)

    @DeleteMapping("/invoices/{id}/attachments/{documentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun deleteInvoiceAttachment(@PathVariable id: UUID, @PathVariable documentId: UUID) =
        attachments.delete(EntityType.INVOICE, id, documentId)
}
