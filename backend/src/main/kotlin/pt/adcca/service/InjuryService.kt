package pt.adcca.service

import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.InjuryRequest
import pt.adcca.controller.dto.InjuryResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.AthleteInjury
import pt.adcca.model.enums.ClinicalStatus
import pt.adcca.repository.AthleteInjuryRepository

/**
 * An athlete's injuries. Until one ends the athlete is unavailable: they start a training as injured
 * and cannot be called up. An injury follows the athlete, whichever team they play in. Without the
 * guardian's consent only the dates are kept: the athlete shows as unavailable, with no health detail.
 */
@Service
class InjuryService(
    private val injuryRepository: AthleteInjuryRepository,
    private val consentService: PhysicalConsentService,
) {

    @Transactional(readOnly = true)
    fun injuredIds(athleteIds: Collection<UUID>): Set<UUID> =
        if (athleteIds.isEmpty()) {
            emptySet()
        } else {
            injuryRepository.findByAthleteIdInAndEndedOnIsNull(athleteIds).map { it.athleteId }.toSet()
        }

    @Transactional(readOnly = true)
    fun open(athleteIds: Collection<UUID>): Map<UUID, AthleteInjury> =
        if (athleteIds.isEmpty()) {
            emptyMap()
        } else {
            injuryRepository.findByAthleteIdInAndEndedOnIsNull(athleteIds).associateBy { it.athleteId }
        }

    @Transactional(readOnly = true)
    fun list(athleteId: UUID): List<InjuryResponse> {
        val consented = consentService.granted(athleteId)
        return injuryRepository.findByAthleteIdOrderByStartedOnDesc(athleteId).map { it.toResponse(consented) }
    }

    @Transactional
    fun start(athleteId: UUID, coachId: UUID, request: InjuryRequest): InjuryResponse {
        if (injuryRepository.findByAthleteIdAndEndedOnIsNull(athleteId).isNotEmpty()) {
            throw BadRequestException(Messages.INJURY_ALREADY_OPEN)
        }
        val injury = AthleteInjury(athleteId, request.startedOn ?: LocalDate.now(), createdBy = coachId)
        return injuryRepository.save(apply(injury, request, coachId)).toResponse(consentService.granted(athleteId))
    }

    @Transactional
    fun update(athleteId: UUID, injuryId: UUID, coachId: UUID, request: InjuryRequest): InjuryResponse {
        val injury = find(athleteId, injuryId)
        request.startedOn?.let { injury.startedOn = it }
        return injuryRepository.save(apply(injury, request, coachId)).toResponse(consentService.granted(athleteId))
    }

    @Transactional
    fun delete(athleteId: UUID, injuryId: UUID) {
        injuryRepository.delete(find(athleteId, injuryId))
    }

    /**
     * The old injured/recovering/available form over injuries: injured or recovering opens or updates the
     * open injury, available closes it. Suspended no longer exists.
     */
    @Transactional
    fun setStatus(athleteId: UUID, coachId: UUID, status: ClinicalStatus, request: InjuryRequest): AthleteInjury? {
        val open = injuryRepository.findByAthleteIdAndEndedOnIsNull(athleteId).firstOrNull()
        return when (status) {
            ClinicalStatus.AVAILABLE -> {
                open?.let {
                    it.endedOn = maxOf(LocalDate.now(), it.startedOn)
                    it.updatedBy = coachId
                    injuryRepository.save(it)
                }
                null
            }
            ClinicalStatus.SUSPENDED -> throw BadRequestException(Messages.INJURY_SUSPENDED_GONE)
            else -> {
                val injury = open ?: AthleteInjury(athleteId, LocalDate.now(), createdBy = coachId)
                injuryRepository.save(apply(injury, request, coachId))
            }
        }
    }

    private fun apply(injury: AthleteInjury, request: InjuryRequest, coachId: UUID): AthleteInjury {
        val ended = request.endedOn
        if (ended != null && ended.isBefore(injury.startedOn)) throw BadRequestException(Messages.INJURY_DATES)
        val consented = consentService.granted(injury.athleteId)
        injury.endedOn = ended
        injury.description = request.description?.trim()?.ifBlank { null }.takeIf { consented }
        injury.expectedReturn = request.expectedReturn.takeIf { consented }
        injury.notes = request.notes?.trim()?.ifBlank { null }.takeIf { consented }
        injury.updatedBy = coachId
        return injury
    }

    private fun find(athleteId: UUID, injuryId: UUID): AthleteInjury =
        injuryRepository.findById(injuryId).filter { it.athleteId == athleteId }
            .orElseThrow { NotFoundException(Messages.INJURY_NOT_FOUND) }

    private fun AthleteInjury.toResponse(consented: Boolean) = InjuryResponse(
        id = id!!,
        startedOn = startedOn,
        endedOn = endedOn,
        description = description.takeIf { consented },
        expectedReturn = expectedReturn.takeIf { consented },
        notes = notes.takeIf { consented },
        open = open,
    )
}
