package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.Modelo2Request
import pt.adcca.controller.dto.Modelo2Response
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.AthleteModelo2
import pt.adcca.model.enums.Modelo2Status
import pt.adcca.repository.AthleteModelo2Repository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamRepository

/**
 * The Modelo 2 of Futsal players ([SportRules.needsModelo2]), one state a season: still to hand in
 * until someone marks it delivered. It warns, never blocks.
 */
@Service
class Modelo2Service(
    private val modelo2Repository: AthleteModelo2Repository,
    private val athleteRepository: AthleteRepository,
    private val teamRepository: TeamRepository,
    private val seasonRepository: SeasonRepository,
) {

    @Transactional(readOnly = true)
    fun statuses(athleteIds: Collection<UUID>): Map<UUID, Modelo2Status> {
        val season = activeSeason() ?: return athleteIds.associateWith { Modelo2Status.PENDING }
        val known = modelo2Repository.findByAthleteIdInAndSeason(athleteIds, season).associateBy { it.athleteId }
        return athleteIds.associateWith { known[it]?.status ?: Modelo2Status.PENDING }
    }

    @Transactional(readOnly = true)
    fun get(athleteId: UUID): Modelo2Response {
        requireAthlete(athleteId)
        val season = activeSeason()
        val status = season?.let { modelo2Repository.findByAthleteIdAndSeason(athleteId, it)?.status }
            ?: Modelo2Status.PENDING
        val applies = teamRepository.findByAthleteId(athleteId).any { SportRules.needsModelo2(it.activity.sport) }
        return Modelo2Response(applies, status, season)
    }

    @Transactional
    fun save(athleteId: UUID, coachId: UUID?, request: Modelo2Request): Modelo2Response {
        requireAthlete(athleteId)
        val status = request.status ?: throw BadRequestException(Messages.MODELO2_INVALID)
        val season = activeSeason() ?: throw BadRequestException(Messages.MODELO2_NO_SEASON)
        val row = modelo2Repository.findByAthleteIdAndSeason(athleteId, season)
            ?: AthleteModelo2(athleteId, season, status)
        row.status = status
        row.updatedBy = coachId
        modelo2Repository.save(row)
        return get(athleteId)
    }

    private fun activeSeason(): String? = seasonRepository.findByIsActiveTrue().map { it.name }.orElse(null)

    private fun requireAthlete(athleteId: UUID) {
        if (!athleteRepository.existsById(athleteId)) {
            throw NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId))
        }
    }
}
