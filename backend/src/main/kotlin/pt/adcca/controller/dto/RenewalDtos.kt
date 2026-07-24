package pt.adcca.controller.dto

import java.time.LocalDate

data class AthleteSearchResult(
    val id: String,
    val name: String,
    val birthDate: LocalDate,
)

data class AthleteRenewalResponse(
    val id: String,
    val name: String,
    val birthDate: LocalDate,
    val gender: String,
    val schoolYear: String?,
    val nif: String?,
    val cc: String?,
    val ccValidity: LocalDate?,
    val niss: String?,
    val healthNumber: String?,
    val address: String?,
    val zipCode: String?,
    val city: String?,
    val phone: String?,
    val height: Int?,
    val weight: Int?,
    val isCaldinhasStudent: Boolean,
    val parent: ParentRenewalResponse,
)

data class ParentRenewalResponse(
    val name: String,
    val email: String,
    val phone: String?,
    val nif: String?,
    val cc: String?,
    val ccValidity: LocalDate?,
    val relation: String,
    val whatsAppConsent: Boolean,
)
