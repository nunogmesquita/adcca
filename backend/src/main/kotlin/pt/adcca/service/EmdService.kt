package pt.adcca.service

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
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamRepository

/**
 * The exame médico-desportivo of athletes on teams that ask for one ([TeamFeatures.emd]), one state a
 * season: to do until someone says otherwise. It warns, never blocks.
 */
@Service
class EmdService(
    private val emdRepository: AthleteEmdRepository,
    private val athleteRepository: AthleteRepository,
    private val teamRepository: TeamRepository,
    private val seasonRepository: SeasonRepository,
) {

    @Transactional(readOnly = true)
    fun statuses(athleteIds: Collection<UUID>): Map<UUID, EmdStatus> {
        val season = activeSeason() ?: return athleteIds.associateWith { EmdStatus.TODO }
        val known = emdRepository.findByAthleteIdInAndSeason(athleteIds, season).associateBy { it.athleteId }
        return athleteIds.associateWith { known[it]?.status ?: EmdStatus.TODO }
    }

    @Transactional(readOnly = true)
    fun get(athleteId: UUID): EmdResponse {
        requireAthlete(athleteId)
        val season = activeSeason()
        val status = season?.let { emdRepository.findByAthleteIdAndSeason(athleteId, it)?.status } ?: EmdStatus.TODO
        val applies = teamRepository.findByAthleteId(athleteId).any { TeamFeatures.of(it).emd }
        return EmdResponse(applies, status, season)
    }

    @Transactional
    fun save(athleteId: UUID, coachId: UUID?, request: EmdRequest): EmdResponse {
        requireAthlete(athleteId)
        val status = request.status ?: throw BadRequestException(Messages.EMD_INVALID)
        val season = activeSeason() ?: throw BadRequestException(Messages.EMD_NO_SEASON)
        val emd = emdRepository.findByAthleteIdAndSeason(athleteId, season) ?: AthleteEmd(athleteId, season, status)
        emd.status = status
        emd.updatedBy = coachId
        emdRepository.save(emd)
        return get(athleteId)
    }

    private fun activeSeason(): String? = seasonRepository.findByIsActiveTrue().map { it.name }.orElse(null)

    private fun requireAthlete(athleteId: UUID) {
        if (!athleteRepository.existsById(athleteId)) {
            throw NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId))
        }
    }
}
