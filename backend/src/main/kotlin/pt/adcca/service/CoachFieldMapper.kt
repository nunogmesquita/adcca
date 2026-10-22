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
    sports = request.sports ?: emptyList()
    phone = request.phone?.ifBlank { null }
    email = request.email?.ifBlank { null }?.trim()
    nif = request.nif?.ifBlank { null }
    cc = request.cc?.ifBlank { null }
    ccValidity = request.ccValidity
    iban = parseIban(request.iban)
    tptdNumber = request.tptdNumber?.ifBlank { null }?.trim()
    tptdValidUntil = request.tptdValidUntil
    uefaGrade = request.uefaGrade
    uefaValidUntil = request.uefaValidUntil
    monthlyPayment = request.monthlyPayment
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
