package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.CancelEnrollmentRequest
import pt.adcca.controller.dto.InvoiceAdjustmentResult
import pt.adcca.controller.dto.InvoiceToSettle
import pt.adcca.service.CancelledEnrollmentSettlementService

/** The invoices a cancelled enrollment left behind, and the admin's decision for each. */
@RestController
@RequestMapping("/api/v1/admin/enrollments/{id}/invoice-adjustments")
@PreAuthorize("hasRole('ADMIN')")
class EnrollmentSettlementController(
    private val settlementService: CancelledEnrollmentSettlementService,
) {

    @GetMapping
    fun pending(@PathVariable id: UUID): List<InvoiceToSettle> = settlementService.pending(id)

    @PutMapping
    fun settle(
        @PathVariable id: UUID,
        @Valid @RequestBody request: CancelEnrollmentRequest,
    ): List<InvoiceAdjustmentResult> = settlementService.settle(id, request.adjustments)
}
