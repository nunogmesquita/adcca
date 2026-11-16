package pt.adcca.service

import pt.adcca.controller.dto.CoachAccountStatus
import pt.adcca.controller.dto.CoachFieldsRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.Coach

/**
 * Applies the common coach fields from a request DTO to the entity. The caller has already checked
 * that a name was sent (see [CoachService]).
 */
fun Coach.applyFieldsFrom(request: CoachFieldsRequest) {
    fullName = request.fullName.orEmpty()
    syncNames()
    birthDate = request.birthDate
    request.gender?.let { gender = it }
    sports = request.sports ?: emptyList()
    phone = request.phone?.ifBlank { null }
    email = request.email?.ifBlank { null }?.trim()
    nif = request.nif?.ifBlank { null }
    cc = request.cc?.ifBlank { null }
    ccValidity = request.ccValidity
    iban = parseIban(request.iban)
    address = request.address?.ifBlank { null }?.trim()
    postalCode = request.postalCode?.ifBlank { null }
    city = request.city?.ifBlank { null }?.trim()
    profession = request.profession?.ifBlank { null }?.trim()
    tptdNumber = request.tptdNumber?.ifBlank { null }?.trim()
    tptdGrade = request.tptdGrade
    tptdValidity = request.tptdValidity
    uefaGrade = request.uefaGrade
    monthlyPayment = request.monthlyPayment
    request.securityManager?.let { securityManager = it }
}

/** The stored form of an IBAN typed by a person; a bad one is a 400. */
fun parseIban(raw: String?): String? {
    if (raw.isNullOrBlank()) return null
    if (!PtIban.isValid(raw)) throw BadRequestException(Messages.IBAN_INVALID)
    return PtIban.normalize(raw)
}

/** Derived from what is stored, never set by hand. */
fun Coach.accountStatus(): CoachAccountStatus = when {
    !active -> CoachAccountStatus.INACTIVE
    cognitoSub == null -> CoachAccountStatus.NO_ACCOUNT
    activatedAt == null -> CoachAccountStatus.INVITED
    profileCompletedAt == null -> CoachAccountStatus.PROFILE_PENDING
    else -> CoachAccountStatus.ACTIVE
}
