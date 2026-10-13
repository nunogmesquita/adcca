package pt.adcca.controller

import java.util.UUID
import pt.adcca.controller.dto.AthleteDetailResponse
import pt.adcca.controller.dto.AthleteListResponse
import pt.adcca.controller.dto.ParentDetailResponse
import pt.adcca.controller.dto.ParentListResponse
import pt.adcca.service.CoachScope

/*
 * Coach-facing views of admin read models. Coaches see contact and sporting data for their own
 * athletes, but never government ids (NIF, CC, NISS, health number), documents, or fees.
 */

internal fun AthleteListResponse.forCoach() = copy(totalMonthlyFee = null)

internal fun AthleteDetailResponse.forCoach(scope: CoachScope) = copy(
    nif = null,
    cc = null,
    ccValidity = null,
    niss = null,
    healthNumber = null,
    parent = parent.copy(nif = null, cc = null, ccValidity = null),
    siblings = siblings.filter { UUID.fromString(it.id) in scope.athleteIds },
    documents = emptyList(),
)

internal fun ParentListResponse.forCoach() = copy(nif = null, cc = null, ccValidity = null, totalMonthlyFee = null)

internal fun ParentDetailResponse.forCoach(scope: CoachScope) = copy(
    nif = null,
    cc = null,
    ccValidity = null,
    address = null,
    postalCode = null,
    city = null,
    documents = emptyList(),
    athletes = athletes
        .filter { UUID.fromString(it.id) in scope.athleteIds }
        .map { it.copy(totalMonthlyFee = null, hasAthleteOverride = false, enrollmentFees = emptyList()) },
)
