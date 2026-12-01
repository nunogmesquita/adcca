package pt.adcca.controller

import java.util.UUID
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import pt.adcca.controller.dto.CampRefundResponse
import pt.adcca.service.AthleteEventService
import pt.adcca.service.CampKind
import pt.adcca.service.CampRefundService
import pt.adcca.service.CampRefundView

/** The summer camps' refunds to make by hand (Férias and Colónias), admin only. */
@RestController
@RequestMapping("/api/v1/admin/camp-refunds")
@Transactional(readOnly = true)
class CampRefundController(private val refundService: CampRefundService) {

    /** Refunds still to make: all, or one camp's, or one edition's. */
    @GetMapping
    fun pending(
        @RequestParam(required = false) kind: CampKind?,
        @RequestParam(required = false) editionId: UUID?,
    ): List<CampRefundResponse> = refundService.pending(kind, editionId).map { it.toResponse() }

    @PutMapping("/{id}/done")
    @Transactional
    fun markRefunded(@PathVariable id: UUID): CampRefundResponse =
        refundService.markRefunded(id, AthleteEventService.currentActor()).toResponse()

    private fun CampRefundView.toResponse() = CampRefundResponse(
        id = refund.id.toString(),
        kind = kind.name,
        enrollmentId = enrollmentId.toString(),
        childName = childName,
        parentName = parentName,
        editionId = editionId.toString(),
        editionName = editionName,
        amount = refund.amount,
        reason = refund.reason,
        createdAt = refund.createdAt?.toString(),
        refundedAt = refund.refundedAt?.toString(),
    )
}
