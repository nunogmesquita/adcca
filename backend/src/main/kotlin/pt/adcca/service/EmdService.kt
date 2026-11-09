package pt.adcca.service

import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.EmdRequest
import pt.adcca.controller.dto.EmdResponse
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.AthleteEmd
import pt.adcca.model.enums.EmdStatus
import pt.adcca.repository.AthleteEmdRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.TeamRepository

/** The exame médico-desportivo of athletes on teams that ask for one ([TeamFeatures.emd]). It warns, never blocks. */
@Service
class EmdService(
    private val emdRepository: AthleteEmdRepository,
    private val athleteRepository: AthleteRepository,
    private val teamRepository: TeamRepository,
) {

    @Transactional(readOnly = true)
    fun statuses(athleteIds: Collection<UUID>): Map<UUID, EmdStatus> {
        val known = emdRepository.findByAthleteIdIn(athleteIds).associateBy { it.athleteId }
        return athleteIds.associateWith { statusOf(known[it]) }
    }

    @Transactional(readOnly = true)
    fun get(athleteId: UUID): EmdResponse {
        requireAthlete(athleteId)
        val emd = emdRepository.findByAthleteId(athleteId)
        val applies = teamRepository.findByAthleteId(athleteId).any { TeamFeatures.of(it).emd }
        return EmdResponse(applies, emd?.expiresOn, emd?.fit, statusOf(emd))
    }

    @Transactional
    fun save(athleteId: UUID, coachId: UUID?, request: EmdRequest): EmdResponse {
        requireAthlete(athleteId)
        val expiresOn = request.expiresOn ?: throw BadRequestException(Messages.EMD_INVALID)
        val fit = request.fit ?: throw BadRequestException(Messages.EMD_INVALID)
        val emd = emdRepository.findByAthleteId(athleteId) ?: AthleteEmd(athleteId, expiresOn, fit)
        emd.expiresOn = expiresOn
        emd.fit = fit
        emd.updatedBy = coachId
        emdRepository.save(emd)
        return get(athleteId)
    }

    private fun statusOf(emd: AthleteEmd?): EmdStatus {
        val today = LocalDate.now(CalendarRules.LISBON)
        return when {
            emd == null -> EmdStatus.MISSING
            emd.expiresOn.isBefore(today) -> EmdStatus.EXPIRED
            !emd.fit -> EmdStatus.NOT_FIT
            emd.expiresOn.isBefore(today.plusDays(WARNING_DAYS)) -> EmdStatus.EXPIRING
            else -> EmdStatus.VALID
        }
    }

    private fun requireAthlete(athleteId: UUID) {
        if (!athleteRepository.existsById(athleteId)) {
            throw NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId))
        }
    }

    private companion object {
        const val WARNING_DAYS = 30L
    }
}
