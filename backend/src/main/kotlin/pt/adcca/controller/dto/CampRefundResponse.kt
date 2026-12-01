package pt.adcca.controller.dto

import java.math.BigDecimal

/** Money owed back by hand for a Férias booking or a Colónias place. */
data class CampRefundResponse(
    val id: String,
    /** FERIAS or COLONIAS. */
    val kind: String,
    val enrollmentId: String,
    val childName: String,
    val parentName: String,
    val editionId: String,
    val editionName: String,
    val amount: BigDecimal,
    val reason: String,
    val createdAt: String?,
    val refundedAt: String?,
)
