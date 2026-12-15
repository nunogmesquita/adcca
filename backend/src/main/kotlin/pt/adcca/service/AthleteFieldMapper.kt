package pt.adcca.service

import pt.adcca.controller.dto.AthleteFieldsRequest
import pt.adcca.model.Athlete
import pt.adcca.model.enums.Gender
import pt.adcca.service.identity.setIdDocument

/**
 * Applies the common athlete fields from a request DTO to the entity.
 */
fun Athlete.applyFieldsFrom(request: AthleteFieldsRequest) {
    name = request.name.trim()
    birthDate = request.birthDate
    gender = Gender.valueOf(request.gender)
    schoolYear = request.schoolYear
    nif = request.nif?.ifBlank { null }
    setIdDocument(request.idDocumentType, request.cc)
    // A new validity answers any pending "send us your new CC" request.
    if (request.ccValidity != ccValidity) ccRenewalRequestedAt = null
    ccValidity = request.ccValidity
    address = request.address?.trim()?.ifBlank { null }
    zipCode = request.zipCode?.trim()?.ifBlank { null }
    city = request.city?.trim()?.ifBlank { null }
    phone = request.phone?.ifBlank { null }
    height = request.height
    weight = request.weight
    isCaldinhasStudent = request.isCaldinhasStudent
    request.isEducatorChild?.let { isEducatorChild = it }
}
