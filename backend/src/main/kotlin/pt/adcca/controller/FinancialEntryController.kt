package pt.adcca.controller

import jakarta.validation.Valid
import java.time.LocalDate
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.config.BusinessTime
import pt.adcca.controller.dto.CreateFinancialEntryRequest
import pt.adcca.controller.dto.FinancialEntryResponse
import pt.adcca.controller.dto.UpdateFinancialEntryRequest
import pt.adcca.controller.dto.toResponse
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.FinancialCategoryType
import pt.adcca.service.FinancialEntryService
import pt.adcca.service.PaymentAttachmentService
import pt.adcca.service.RecurringEntryService

@RestController
@RequestMapping("/api/v1/admin/financial/entries")
@Transactional(readOnly = true)
@PreAuthorize("hasRole('ADMIN')")
class FinancialEntryController(
    private val entryService: FinancialEntryService,
    private val recurringEntryService: RecurringEntryService,
    private val attachments: PaymentAttachmentService,
) {

    @GetMapping
    fun listAll(
        @RequestParam(required = false) categoryId: UUID?,
        @RequestParam(required = false) type: FinancialCategoryType?,
        @RequestParam(required = false) from: LocalDate?,
        @RequestParam(required = false) to: LocalDate?,
        @RequestParam(required = false) recurring: Boolean?,
        @RequestParam(required = false) withoutAttachment: Boolean?,
    ): List<FinancialEntryResponse> {
        val entries = entryService.findAll(categoryId, type, from, to, recurring, withoutAttachment)
        val counts = attachments.counts(EntityType.FINANCIAL_ENTRY, entries.mapNotNull { it.id })
        return entries.map { it.toResponse(counts[it.id] ?: 0) }
    }

    @GetMapping("/{id}")
    fun getById(@PathVariable id: UUID): FinancialEntryResponse =
        entryService.findById(id).let {
            it.toResponse(attachments.counts(EntityType.FINANCIAL_ENTRY, listOf(id))[id] ?: 0)
        }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    fun create(
        @Valid @RequestBody request: CreateFinancialEntryRequest,
    ): FinancialEntryResponse =
        entryService.create(
            categoryId = UUID.fromString(request.categoryId),
            description = request.description,
            amount = request.amount,
            date = request.date,
            isRecurring = request.isRecurring,
            recurrenceEnd = request.recurrenceEnd,
        ).toResponse()

    @PutMapping("/{id}")
    @Transactional
    fun update(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateFinancialEntryRequest,
    ): FinancialEntryResponse =
        entryService.update(
            id = id,
            categoryId = request.categoryId?.let { UUID.fromString(it) },
            description = request.description,
            amount = request.amount,
            date = request.date,
            recurrenceEnd = request.recurrenceEnd,
        ).let { it.toResponse(attachments.counts(EntityType.FINANCIAL_ENTRY, listOf(id))[id] ?: 0) }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    fun delete(@PathVariable id: UUID) = entryService.delete(id)

    @PostMapping("/generate-recurring")
    @Transactional
    fun generateRecurring(): Map<String, Int> {
        val count = recurringEntryService.generateForMonth(BusinessTime.today())
        return mapOf("generated" to count)
    }
}
