package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.SquadAthleteResponse
import pt.adcca.controller.dto.SquadInjuryResponse
import pt.adcca.controller.dto.UpdateRosterEntryRequest
import pt.adcca.error.NotFoundException
import pt.adcca.model.AthleteInjury
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.enums.EmdStatus
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.TeamRepository

@Service
class CoachSquadService(
    private val coachTeamAccess: CoachTeamAccess,
    private val teamRepository: TeamRepository,
    private val injuryService: InjuryService,
    private val enrollmentRepository: EnrollmentRepository,
    private val documentService: DocumentService,
    private val teamService: TeamService,
    private val emdService: EmdService,
    private val modelo2Service: Modelo2Service,
) {

    fun getSquad(teamId: UUID, coachId: UUID): List<SquadAthleteResponse> {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException("Equipa não encontrada")

        coachTeamAccess.require(team, coachId, TeamAccess.READ)

        val squad = activeSquad(team)
        val ids = squad.map { it.athlete.id!! }
        val injuries = injuryService.open(ids)
        val photoUrls = documentService.getPhotoUrls(EntityType.ATHLETE, ids)
        val emd = emdOf(team, ids)
        val modelo2 = if (SportRules.needsModelo2(team.activity.sport)) modelo2Service.statuses(ids) else emptyMap()

        return squad
            .map { ta ->
                val id = ta.athlete.id
                ta.toSquadResponse(injuries[id], photoUrls[id], emd[id]).copy(modelo2 = modelo2[id])
            }
            .sortedWith(compareBy(nullsLast()) { it.jerseyNumber })
    }

    @Transactional
    fun updateRosterEntry(
        teamId: UUID,
        athleteId: UUID,
        coachId: UUID,
        request: UpdateRosterEntryRequest,
    ): SquadAthleteResponse {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException("Equipa não encontrada")
        coachTeamAccess.require(team, coachId, TeamAccess.WRITE)
        if (activeSquad(team).none { it.athlete.id == athleteId }) {
            throw NotFoundException("Atleta não encontrado nesta equipa")
        }

        teamService.updateRosterEntry(teamId, athleteId, request.jerseyNumber, request.position)
        return getSquad(teamId, coachId).first { it.athleteId == athleteId }
    }

    /**
     * The squad is the roster minus athletes with no ACTIVE enrollment in the team's sport and season;
     * their history stays.
     */
    fun activeSquad(team: Team): List<TeamAthlete> {
        if (team.teamAthletes.isEmpty()) return emptyList()
        val activity = team.activity
        val active = enrollmentRepository
            .findActiveAthleteIdsBySeasonAndSport(
                team.teamAthletes.map { it.athlete.id!! },
                activity.season,
                activity.sport,
            ).toSet()
        return team.teamAthletes.filter { it.athlete.id in active }
    }

    private fun emdOf(team: Team, ids: List<UUID>): Map<UUID, EmdStatus> =
        if (TeamFeatures.of(team).emd) emdService.statuses(ids) else emptyMap()

    private fun TeamAthlete.toSquadResponse(
        injury: AthleteInjury?,
        photoUrl: String?,
        emd: EmdStatus?,
    ) =
        SquadAthleteResponse(
            athleteId = athlete.id!!,
            name = athlete.name,
            birthDate = athlete.birthDate.toString(),
            gender = athlete.gender.name,
            jerseyNumber = jerseyNumber,
            position = position,
            photoUrl = photoUrl,
            height = athlete.height,
            weight = athlete.weight,
            injury = injury?.let {
                SquadInjuryResponse(
                    description = it.description,
                    expectedReturn = it.expectedReturn,
                    stage = it.stage,
                )
            },
            emd = emd,
        )
}
