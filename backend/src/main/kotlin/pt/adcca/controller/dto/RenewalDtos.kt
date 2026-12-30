package pt.adcca.controller.dto

import java.time.LocalDate
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.IdDocumentType

data class AthleteSearchResult(
    val id: String,
    val name: String,
    val birthDate: LocalDate,
    val gender: Gender,
    /** An archived athlete; the parent can renew it, which brings it back. */
    val archived: Boolean = false,
    /** Signed link to the athlete's photo; set only by the admin search, null when there is none. */
    val photoUrl: String? = null,
    /** The guardian, to tell apart two athletes of the same name; set only by the admin search. */
    val parentName: String? = null,
    /** Son or daughter of an educator of the Colégio: the Férias educator discount applies. */
    @get:com.fasterxml.jackson.annotation.JsonProperty("isEducatorChild")
    val isEducatorChild: Boolean = false,
)

data class AthleteRenewalResponse(
    val id: String,
    val name: String,
    val birthDate: LocalDate,
    val gender: String,
    val schoolYear: String?,
    val suggestedSchoolYear: String?,
    val nif: String?,
    val cc: String?,
    val idDocumentType: IdDocumentType = IdDocumentType.CITIZEN_CARD,
    val ccValidity: LocalDate?,
    val address: String?,
    val zipCode: String?,
    val city: String?,
    val phone: String?,
    val height: Int?,
    val weight: Int?,
    val caldinhasStudent: Boolean,
    val educatorChild: Boolean = false,
    val parent: ParentRenewalResponse,
    val documents: List<DocumentSummary>,
    val alreadyEnrolledInActiveSeason: Boolean,
)

data class ParentRenewalResponse(
    val name: String,
    val email: String,
    val phone: String?,
    val nif: String?,
    val cc: String?,
    val idDocumentType: IdDocumentType = IdDocumentType.CITIZEN_CARD,
    val ccValidity: LocalDate?,
    val relation: String,
    val whatsAppConsent: Boolean,
)

data class DocumentSummary(
    val id: String,
    val entityType: String,
    val docType: String,
    val fileName: String,
    val uploadedAt: String?,
)
