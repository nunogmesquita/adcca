package pt.adcca.service

import pt.adcca.controller.dto.CoachAccountStatus
import pt.adcca.controller.dto.CoachFieldsRequest
import pt.adcca.model.Coach

/**
 * Applies the common coach fields from a request DTO to the entity. The caller has already checked
 * that a name was sent (see [CoachService]).
 */
fun Coach.applyFieldsFrom(request: CoachFieldsRequest) {
    val (given, family) = if (!request.givenName.isNullOrBlank()) {
        request.givenName!!.trim() to request.familyName?.trim()?.ifBlank { null }
    } else {
        Coach.splitName(request.name.orEmpty())
    }
    givenName = given
    familyName = family
    name = Coach.fullName(given, family)
    birthDate = request.birthDate
    sports = request.sports ?: emptyList()
    phone = request.phone?.ifBlank { null }
    email = request.email?.ifBlank { null }?.trim()
    nif = request.nif?.ifBlank { null }
    cc = request.cc?.ifBlank { null }
    ccValidity = request.ccValidity
    tptdNumber = request.tptdNumber?.ifBlank { null }?.trim()
    tptdValidUntil = request.tptdValidUntil
    uefaGrade = request.uefaGrade
    uefaValidUntil = request.uefaValidUntil
    monthlyPayment = request.monthlyPayment
}

/** Derived from what is stored, never set by hand. */
fun Coach.accountStatus(): CoachAccountStatus = when {
    !active -> CoachAccountStatus.INACTIVE
    cognitoSub == null -> CoachAccountStatus.NO_ACCOUNT
    activatedAt == null -> CoachAccountStatus.INVITED
    profileCompletedAt == null -> CoachAccountStatus.PROFILE_PENDING
    else -> CoachAccountStatus.ACTIVE
}
