package pt.adcca.service

import java.time.LocalDate
import java.time.temporal.ChronoUnit
import org.springframework.stereotype.Component
import pt.adcca.controller.dto.InjuryClearanceResponse
import pt.adcca.controller.dto.InjuryGateResponse
import pt.adcca.controller.dto.InjuryResponse
import pt.adcca.controller.dto.InjuryStageChangeResponse
import pt.adcca.model.AthleteInjury
import pt.adcca.model.InjuryGateResult
import pt.adcca.model.enums.InjurySeverity
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.InjuryStageChangeRepository

/** What an injury shows: everything with the guardian's consent, only dates and the clearance owed without it. */
@Component
class InjuryResponseMapper(
    private val stageRepository: InjuryStageChangeRepository,
    private val consentService: PhysicalConsentService,
    private val documentService: DocumentService,
    private val coachRepository: CoachRepository,
) {

    fun toResponse(injury: AthleteInjury): InjuryResponse = toResponses(listOf(injury)).single()

    /** All of one athlete's. */
    fun toResponses(injuries: List<AthleteInjury>): List<InjuryResponse> {
        val consented = injuries.firstOrNull()?.let { consentService.granted(it.athleteId) } == true
        val ids = injuries.mapNotNull { it.id }
        val changes = if (consented) {
            stageRepository.findByInjuryIdInOrderByChangedOnAscCreatedAtAsc(ids).groupBy { it.injuryId }
        } else {
            emptyMap()
        }
        val coaches = coachRepository.findAllById(changes.values.flatten().mapNotNull { it.changedBy }.toSet())
            .associate { it.id to it.name }
        return injuries.map { injury ->
            val history = changes[injury.id].orEmpty()
                .map { InjuryStageChangeResponse(it.stage, it.changedOn, coaches[it.changedBy]) }
            if (consented) detailed(injury, history) else datesOnly(injury)
        }
    }

    private fun detailed(injury: AthleteInjury, history: List<InjuryStageChangeResponse>) = InjuryResponse(
        id = injury.id!!,
        startedOn = injury.startedOn,
        endedOn = injury.endedOn,
        description = injury.description,
        expectedReturn = injury.expectedReturn,
        notes = injury.notes,
        open = injury.open,
        daysLost = daysLost(injury),
        severity = severity(daysLost(injury)),
        bodyPart = injury.bodyPart,
        kind = injury.kind,
        mechanism = injury.mechanism,
        action = injury.action,
        occurredIn = injury.occurredIn,
        matchMinute = injury.matchMinute,
        matchSet = injury.matchSet,
        diagnosedBy = injury.diagnosedBy,
        parentNotified = injury.parentNotified,
        stage = injury.stage,
        modifications = injury.modifications,
        minuteCap = injury.minuteCap,
        gateTests = injury.gateTests.map { it.toResponse() },
        clearance = injury.clearanceDocumentId?.let { documentId ->
            InjuryClearanceResponse(
                injury.clearanceName,
                injury.clearanceRole,
                injury.clearanceDate,
                documentService.getDownloadUrls(listOf(documentId))[documentId],
            )
        },
        needsClearance = injury.needsClearance,
        history = history,
    )

    private fun datesOnly(injury: AthleteInjury) = InjuryResponse(
        id = injury.id!!,
        startedOn = injury.startedOn,
        endedOn = injury.endedOn,
        description = null,
        expectedReturn = null,
        notes = null,
        open = injury.open,
        daysLost = daysLost(injury),
        severity = null,
        bodyPart = null,
        kind = null,
        mechanism = null,
        action = null,
        occurredIn = null,
        matchMinute = null,
        diagnosedBy = null,
        parentNotified = false,
        stage = null,
        modifications = emptyList(),
        minuteCap = null,
        gateTests = emptyList(),
        clearance = null,
        needsClearance = injury.needsClearance,
        history = emptyList(),
    )

    private fun InjuryGateResult.toResponse() = InjuryGateResponse(
        test,
        testedOn,
        injuredSide,
        healthySide,
        healthySide.takeIf { it.signum() > 0 }?.let { (injuredSide.toDouble() / it.toDouble() * PERCENT).toInt() },
    )

    private fun daysLost(injury: AthleteInjury): Long =
        ChronoUnit.DAYS.between(injury.startedOn, injury.endedOn ?: LocalDate.now(CalendarRules.LISBON))
            .coerceAtLeast(0)

    private fun severity(days: Long): InjurySeverity? = when {
        days == 0L -> null
        days <= MINIMAL_DAYS -> InjurySeverity.MINIMAL
        days <= MILD_DAYS -> InjurySeverity.MILD
        days <= MODERATE_DAYS -> InjurySeverity.MODERATE
        else -> InjurySeverity.SEVERE
    }

    private companion object {
        const val PERCENT = 100
        const val MINIMAL_DAYS = 3L
        const val MILD_DAYS = 7L
        const val MODERATE_DAYS = 28L
    }
}
