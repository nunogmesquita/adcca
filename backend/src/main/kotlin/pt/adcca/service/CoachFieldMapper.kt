package pt.adcca.service

import pt.adcca.controller.dto.CoachFieldsRequest
import pt.adcca.model.Coach

/**
 * Applies the common coach fields from a request DTO to the entity.
 */
fun Coach.applyFieldsFrom(request: CoachFieldsRequest) {
    name = request.name.trim()
    birthDate = request.birthDate
    sports = request.sports ?: emptyList()
    phone = request.phone?.ifBlank { null }
    email = request.email?.ifBlank { null }
    nif = request.nif?.ifBlank { null }
    cc = request.cc?.ifBlank { null }
    monthlyPayment = request.monthlyPayment
}
