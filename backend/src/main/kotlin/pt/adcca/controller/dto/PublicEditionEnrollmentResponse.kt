package pt.adcca.controller.dto

import java.math.BigDecimal

/**
 * What a public colónias / férias sign-up returns. Deliberately carries no parent data: a new-child
 * sign-up may be matched to an existing parent by email, and the submitter must not learn who that
 * parent is.
 */
data class PublicEditionEnrollmentResponse(
    val id: String,
    val editionName: String,
    val childName: String,
    val amount: BigDecimal,
    val billingMonth: String,
    val status: String,
    val waitlisted: Boolean,
    val selectedDays: List<String> = emptyList(),
)
