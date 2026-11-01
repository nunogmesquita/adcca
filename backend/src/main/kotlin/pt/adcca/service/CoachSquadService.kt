package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.ClinicalStatusResponse
import pt.adcca.controller.dto.InjuryRequest
import pt.adcca.controller.dto.SquadAthleteResponse
import pt.adcca.controller.dto.TeamNivelResponse
import pt.adcca.controller.dto.TeamTacticsResponse
import pt.adcca.controller.dto.UpdateClinicalStatusRequest
import pt.adcca.controller.dto.UpdateRosterEntryRequest
import pt.adcca.controller.dto.UpdateTeamNivelRequest
import pt.adcca.controller.dto.UpdateTeamTacticsRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.AthleteInjury
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.enums.ClinicalStatus
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.TeamRepository

@Service
class CoachSquadService(
    private val teamRepository: TeamRepository,
    private val injuryService: InjuryService,
    private val enrollmentRepository: EnrollmentRepository,
    private val documentService: DocumentService,
    private val teamService: TeamService,
    private val consentService: PhysicalConsentService,
) {

    fun getSquad(teamId: UUID, coachId: UUID): List<SquadAthleteResponse> {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException("Equipa não encontrada")

        CoachTeamAccess.require(team, coachId)

        val squad = activeSquad(team)
        val ids = squad.map { it.athlete.id!! }
        val injuries = injuryService.open(ids)
        val photoUrls = documentService.getPhotoUrls(EntityType.ATHLETE, ids)
        val consent = consentService.grantedFor(ids)

        return squad
            .map { ta ->
                val id = ta.athlete.id
                ta.toSquadResponse(injuries[id], photoUrls[id], consent[id] == true)
            }
            .sortedWith(compareBy(nullsLast()) { it.jerseyNumber })
    }

    @Transactional
    fun updateClinicalStatus(
        teamId: UUID,
        athleteId: UUID,
        coachId: UUID,
        request: UpdateClinicalStatusRequest,
    ): SquadAthleteResponse {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException("Equipa não encontrada")

        CoachTeamAccess.require(team, coachId)

        val teamAthlete = activeSquad(team).find { it.athlete.id == athleteId }
            ?: throw NotFoundException("Atleta não encontrado nesta equipa")

        val injury = injuryService.setStatus(
            athleteId,
            coachId,
            request.status,
            InjuryRequest(
                description = request.injuryDescription,
                expectedReturn = request.expectedReturn,
                notes = request.notes,
            ),
        )
        val photoUrl = documentService.getPhotoUrls(EntityType.ATHLETE, listOf(athleteId))[athleteId]

        return teamAthlete.toSquadResponse(injury, photoUrl, consentService.granted(athleteId))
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
        CoachTeamAccess.require(team, coachId)
        if (activeSquad(team).none { it.athlete.id == athleteId }) {
            throw NotFoundException("Atleta não encontrado nesta equipa")
        }

        teamService.updateRosterEntry(teamId, athleteId, request.jerseyNumber, request.position)
        return getSquad(teamId, coachId).first { it.athleteId == athleteId }
    }

    @Transactional
    fun updateTactics(teamId: UUID, coachId: UUID, request: UpdateTeamTacticsRequest): TeamTacticsResponse {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException("Equipa não encontrada")
        CoachTeamAccess.require(team, coachId)
        val tactics = request.tactics.orEmpty().map { it.trim() }.filter { it.isNotEmpty() }.distinct()
        val fits = tactics.size in 1..MAX_TACTICS && tactics.all { it.length <= MAX_TACTIC_LENGTH }
        if (AgeRules.of(team)?.tactics != true || !fits) throw BadRequestException(Messages.TEAM_TACTICS_INVALID)
        team.tactics = tactics
        teamRepository.save(team)
        return TeamTacticsResponse(team.tactics)
    }

    @Transactional
    fun updateNivel(teamId: UUID, coachId: UUID, request: UpdateTeamNivelRequest): TeamNivelResponse {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException("Equipa não encontrada")
        CoachTeamAccess.require(team, coachId)
        if (AgeRules.of(team)?.tagging != true) throw BadRequestException(Messages.TEAM_NIVEL_NOT_USED)
        team.nivel = request.nivel
        teamRepository.save(team)
        return TeamNivelResponse(AgeRules.nivelOf(team))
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

    private fun TeamAthlete.toSquadResponse(injury: AthleteInjury?, photoUrl: String?, consented: Boolean) =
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
            clinicalStatus = injury?.let {
                ClinicalStatusResponse(
                    status = ClinicalStatus.INJURED,
                    injuryDescription = it.description.takeIf { consented },
                    expectedReturn = it.expectedReturn.takeIf { consented },
                    notes = it.notes.takeIf { consented },
                    updatedAt = it.updatedAt,
                )
            },
            physicalConsent = consented,
        )

    private companion object {
        const val MAX_TACTICS = 6
        const val MAX_TACTIC_LENGTH = 20
    }
}
