package pt.adcca.controller

import java.util.UUID
import pt.adcca.controller.dto.AthleteDetailResponse
import pt.adcca.controller.dto.ActivityEnrolledAthleteResponse
import pt.adcca.controller.dto.ActivityResponse
import pt.adcca.controller.dto.AthleteListResponse
import pt.adcca.controller.dto.ParentDetailResponse
import pt.adcca.controller.dto.ParentListResponse
import pt.adcca.controller.dto.TeamResponse
import pt.adcca.service.CoachScope

/*
 * Coach-facing views of admin read models. Coaches see contact and sporting data for their own
 * athletes, but never the NIF, documents, fees, what a parent or the club wrote about them (Observações,
 * Notas), whether a discount applies (coach's child, educator's child), or whether a family's fees are
 * suspended. The one government id they get is a guardian's identity document number, and only in the
 * guardians list (for a match sheet); detail pages leave it out.
 */

internal fun AthleteListResponse.forCoach() = copy(
    totalMonthlyFee = null,
    nif = null,
    cc = null,
    ccValidity = null,
    parentNif = null,
    isEducatorChild = false,
    documentTypes = emptyList(),
)

internal fun AthleteDetailResponse.forCoach(scope: CoachScope) = copy(
    nif = null,
    cc = null,
    ccValidity = null,
    isEducatorChild = false,
    parent = parent.copy(nif = null, cc = null, ccValidity = null),
    siblings = siblings.filter { UUID.fromString(it.id) in scope.athleteIds },
    enrollmentHistory = enrollmentHistory.map { it.copy(isCoachChild = false, observations = null, byClub = false) },
    documents = emptyList(),
    notes = null,
)

internal fun ParentListResponse.forCoach(scope: CoachScope): ParentListResponse {
    // Only the children in the coach's own teams.
    val shown = athleteIds.indices.filter { UUID.fromString(athleteIds[it]) in scope.athleteIds }
    // Of the identity document a coach gets the number only (e.g. for a match sheet).
    return copy(
        nif = null,
        ccValidity = null,
        idDocumentType = null,
        totalMonthlyFee = null,
        isCoachChild = false,
        athleteIds = shown.map { athleteIds[it] },
        athleteNames = shown.map { athleteNames[it] },
        athleteCount = shown.size,
    )
}

internal fun ParentDetailResponse.forCoach(scope: CoachScope) = copy(
    nif = null,
    cc = null,
    ccValidity = null,
    isCoachChild = false,
    documents = emptyList(),
    athletes = athletes
        .filter { UUID.fromString(it.id) in scope.athleteIds }
        .map { it.copy(totalMonthlyFee = null, hasAthleteOverride = false, enrollmentFees = emptyList()) },
    // Archived children are outside every coach's teams, and carry fees and override notes.
    archivedAthletes = emptyList(),
    coGuardedAthletes = coGuardedAthletes.filter { UUID.fromString(it.id) in scope.athleteIds },
)

internal fun ActivityResponse.forCoach() = copy(suspendedAthleteCount = 0)

internal fun ActivityEnrolledAthleteResponse.forCoach() = copy(suspended = false)

internal fun TeamResponse.forCoach() = copy(athletes = athletes.map { it.copy(suspended = false) })
