package pt.adcca.service

import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.InjuryGateRequest
import pt.adcca.controller.dto.InjuryRequest
import pt.adcca.controller.dto.InjuryResponse
import pt.adcca.controller.dto.InjuryStageRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.AthleteInjury
import pt.adcca.model.InjuryGateResult
import pt.adcca.model.InjuryStageChange
import pt.adcca.model.RtpStages
import pt.adcca.model.enums.InjuryKind
import pt.adcca.repository.AthleteInjuryRepository
import pt.adcca.repository.InjuryStageChangeRepository

/**
 * An athlete's injuries. Until one ends the athlete is unavailable, and they come back along the
 * return-to-play stages: coaches move them, and only stage 7 lets them be called up. An injury follows
 * the athlete, whichever team they play in. Without the guardian's consent only the dates are kept
 * and shown: the athlete is unavailable, with no health detail.
 *
 * A concussion is the one hard gate: without a doctor's clearance nothing moves it past the contact
 * stages, ends it, deletes it or relabels it.
 */
@Service
class InjuryService(
    private val injuryRepository: AthleteInjuryRepository,
    private val stageRepository: InjuryStageChangeRepository,
    private val consentService: PhysicalConsentService,
    private val documentService: DocumentService,
    private val mapper: InjuryResponseMapper,
) {

    @Transactional(readOnly = true)
    fun open(athleteIds: Collection<UUID>): Map<UUID, AthleteInjury> =
        if (athleteIds.isEmpty()) {
            emptyMap()
        } else {
            injuryRepository.findByAthleteIdInAndEndedOnIsNull(athleteIds).associateBy { it.athleteId }
        }

    /** Those who can't be called up. */
    @Transactional(readOnly = true)
    fun blockedFromGames(athleteIds: Collection<UUID>): Set<UUID> =
        open(athleteIds).filterValues { !it.matchReady }.keys

    /** Those not yet back with the group: they start a session as injured. */
    @Transactional(readOnly = true)
    fun outOfTraining(athleteIds: Collection<UUID>): Set<UUID> =
        open(athleteIds).filterValues { it.stage < RtpStages.TRAINING }.keys

    @Transactional(readOnly = true)
    fun list(athleteId: UUID): List<InjuryResponse> {
        return mapper.toResponses(injuryRepository.findByAthleteIdOrderByStartedOnDesc(athleteId))
    }

    @Transactional
    fun start(athleteId: UUID, coachId: UUID, request: InjuryRequest): InjuryResponse {
        if (injuryRepository.findByAthleteIdAndEndedOnIsNull(athleteId).isNotEmpty()) {
            throw BadRequestException(Messages.INJURY_ALREADY_OPEN)
        }
        val injury = AthleteInjury(athleteId, request.startedOn ?: today(), createdBy = coachId)
        val saved = injuryRepository.save(apply(injury, request, coachId))
        stageRepository.save(InjuryStageChange(saved.id!!, 0, saved.startedOn, coachId))
        return response(saved)
    }

    @Transactional
    fun update(athleteId: UUID, injuryId: UUID, coachId: UUID, request: InjuryRequest): InjuryResponse {
        val injury = find(athleteId, injuryId)
        request.startedOn?.let { injury.startedOn = it }
        return response(injuryRepository.save(apply(injury, request, coachId)))
    }

    @Transactional
    fun delete(athleteId: UUID, injuryId: UUID) {
        val injury = find(athleteId, injuryId)
        requireClearance(injury)
        injuryRepository.delete(injury)
        injuryRepository.flush()
        injury.clearanceDocumentId?.let(documentService::deleteDocument)
    }

    @Transactional
    fun moveStage(athleteId: UUID, injuryId: UUID, coachId: UUID, request: InjuryStageRequest): InjuryResponse {
        val injury = find(athleteId, injuryId)
        requireConsent(athleteId)
        if (!injury.open) throw BadRequestException(Messages.INJURY_ENDED)
        val stage = request.stage?.takeIf { it in 0..RtpStages.MAX }
            ?: throw BadRequestException(Messages.INJURY_STAGE_INVALID)
        if (stage >= RtpStages.CONTACT) requireClearance(injury)
        if (stage != injury.stage) {
            injury.stage = stage
            injury.updatedBy = coachId
            stageRepository.save(InjuryStageChange(injuryId, stage, today(), coachId))
        }
        return response(injuryRepository.save(injury))
    }

    @Transactional
    fun addGateTest(athleteId: UUID, injuryId: UUID, coachId: UUID, request: InjuryGateRequest): InjuryResponse {
        val injury = find(athleteId, injuryId)
        requireConsent(athleteId)
        val test = request.test ?: throw BadRequestException(Messages.INJURY_GATE_INVALID)
        val injuredSide = request.injuredSide?.takeIf { it.signum() >= 0 }
        val healthySide = request.healthySide?.takeIf { it.signum() >= 0 }
        if (injuredSide == null || healthySide == null) throw BadRequestException(Messages.INJURY_GATE_INVALID)
        val result = InjuryGateResult(test, request.testedOn ?: today(), injuredSide, healthySide)
        injury.gateTests = injury.gateTests + result
        injury.updatedBy = coachId
        return response(injuryRepository.save(injury))
    }

    private fun apply(injury: AthleteInjury, request: InjuryRequest, coachId: UUID): AthleteInjury {
        val ended = request.endedOn
        if (ended != null && ended.isBefore(injury.startedOn)) throw BadRequestException(Messages.INJURY_DATES)
        val consented = consentService.granted(injury.athleteId)
        val relabelled = consented && request.kind != InjuryKind.CONCUSSAO
        if (ended != null || relabelled) requireClearance(injury)
        injury.endedOn = ended
        injury.updatedBy = coachId
        // Without consent nothing changes but the dates: what is on file stays, unseen, and its gate holds.
        if (consented) applyDetail(injury, request)
        return injury
    }

    private fun applyDetail(injury: AthleteInjury, request: InjuryRequest) {
        injury.description = request.description?.trim()?.ifBlank { null }
        injury.expectedReturn = request.expectedReturn
        injury.notes = request.notes?.trim()?.ifBlank { null }
        injury.bodyPart = request.bodyPart
        injury.kind = request.kind
        injury.mechanism = request.mechanism
        injury.action = request.action
        injury.occurredIn = request.occurredIn
        injury.matchMinute = request.matchMinute
        injury.matchSet = request.matchSet?.also {
            if (it !in 1..SetResult.MAX_SETS) throw BadRequestException(Messages.INJURY_SET_INVALID)
        }
        injury.diagnosedBy = request.diagnosedBy
        injury.parentNotified = request.parentNotified == true
        injury.modifications = request.modifications.orEmpty().distinct()
        injury.minuteCap = request.minuteCap
        // Becoming a concussion later closes the gate on a player already past it.
        if (injury.needsClearance && injury.stage >= RtpStages.CONTACT) {
            injury.stage = RtpStages.CONTACT - 1
            stageRepository.save(InjuryStageChange(injury.id!!, injury.stage, today(), injury.updatedBy))
        }
    }

    private fun requireClearance(injury: AthleteInjury) {
        if (injury.needsClearance) throw BadRequestException(Messages.INJURY_NEEDS_CLEARANCE)
    }

    private fun requireConsent(athleteId: UUID) {
        if (!consentService.granted(athleteId)) throw BadRequestException(Messages.INJURY_NO_CONSENT)
    }

    private fun find(athleteId: UUID, injuryId: UUID): AthleteInjury =
        injuryRepository.findById(injuryId).filter { it.athleteId == athleteId }
            .orElseThrow { NotFoundException(Messages.INJURY_NOT_FOUND) }

    private fun today(): LocalDate = LocalDate.now(CalendarRules.LISBON)

    private fun response(injury: AthleteInjury): InjuryResponse = mapper.toResponse(injury)
}
