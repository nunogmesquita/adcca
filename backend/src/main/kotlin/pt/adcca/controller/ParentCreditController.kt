package pt.adcca.controller

import jakarta.validation.Valid
import java.util.UUID
import org.springframework.http.HttpStatus
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.AddParentCreditRequest
import pt.adcca.controller.dto.ParentBalanceResponse
import pt.adcca.controller.dto.ParentCreditResponse
import pt.adcca.model.ParentCredit
import pt.adcca.service.ParentCreditService

@RestController
@RequestMapping("/api/v1/admin/parents/{parentId}/credits")
@PreAuthorize("hasRole('ADMIN')")
class ParentCreditController(
    private val parentCreditService: ParentCreditService,
) {

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun addCredit(
        @PathVariable parentId: UUID,
        @Valid @RequestBody request: AddParentCreditRequest,
    ): ParentCreditResponse {
        val credit = parentCreditService.addCredit(
            parentId = parentId,
            amount = request.amount,
            reason = request.reason,
        )
        return credit.toResponse()
    }

    @GetMapping
    fun getBalance(@PathVariable parentId: UUID): ParentBalanceResponse {
        val balance = parentCreditService.getAvailableBalance(parentId)
        val credits = parentCreditService.listByParent(parentId)
        return ParentBalanceResponse(
            parentId = parentId.toString(),
            availableBalance = balance,
            credits = credits.map { it.toResponse() },
        )
    }
}

private fun ParentCredit.toResponse(): ParentCreditResponse {
    return ParentCreditResponse(
        id = id.toString(),
        parentId = parent.id.toString(),
        amount = amount,
        remaining = remaining,
        reason = reason,
        appliedInvoiceId = appliedInvoice?.id?.toString(),
        createdAt = createdAt?.toString(),
    )
}
