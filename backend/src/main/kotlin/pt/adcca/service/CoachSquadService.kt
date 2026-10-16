package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.ClinicalStatusResponse
import pt.adcca.controller.dto.SquadAthleteResponse
import pt.adcca.controller.dto.UpdateClinicalStatusRequest
import pt.adcca.controller.dto.UpdateRosterEntryRequest
import pt.adcca.error.NotFoundException
import pt.adcca.model.Athlete
import pt.adcca.model.AthleteClinicalStatus
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.enums.ClinicalStatus
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.AthleteClinicalStatusRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.TeamRepository

@Service
class CoachSquadService(
    private val teamRepository: TeamRepository,
    private val athleteClinicalStatusRepository: AthleteClinicalStatusRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val documentService: DocumentService,
    private val teamService: TeamService,
) {

    fun getSquad(teamId: UUID, coachId: UUID): List<SquadAthleteResponse> {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException("Equipa não encontrada")

        CoachTeamAccess.require(team, coachId)

        val clinicalStatuses = athleteClinicalStatusRepository.findByTeamId(teamId)
            .associateBy { it.athlete.id }
        val squad = activeSquad(team)
        val photoUrls = documentService.getPhotoUrls(EntityType.ATHLETE, squad.map { it.athlete.id!! })

        return squad
            .map { ta -> ta.toSquadResponse(clinicalStatuses[ta.athlete.id], photoUrls[ta.athlete.id]) }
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

        val clinicalStatus = upsertClinicalStatus(team, teamAthlete.athlete, teamId, athleteId, request)
        val photoUrl = documentService.getPhotoUrls(EntityType.ATHLETE, listOf(athleteId))[athleteId]

        return teamAthlete.toSquadResponse(clinicalStatus, photoUrl)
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

    /** The squad is the roster minus athletes whose enrollment was cancelled; their history stays. */
    private fun activeSquad(team: Team): List<TeamAthlete> {
        val active = enrollmentRepository.findActiveAthleteRefsByActivityIdIn(listOf(team.activity.id!!))
            .map { it.athleteId }
            .toSet()
        return team.teamAthletes.filter { it.athlete.id in active }
    }

    private fun TeamAthlete.toSquadResponse(status: AthleteClinicalStatus?, photoUrl: String?) =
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
            clinicalStatus = status?.let {
                ClinicalStatusResponse(
                    status = it.status,
                    injuryDescription = it.injuryDescription,
                    expectedReturn = it.expectedReturn,
                    notes = it.notes,
                    updatedAt = it.updatedAt,
                )
            },
        )

    private fun upsertClinicalStatus(
        team: Team,
        athlete: Athlete,
        teamId: UUID,
        athleteId: UUID,
        request: UpdateClinicalStatusRequest,
    ): AthleteClinicalStatus {
        val injuryDescription = if (request.status == ClinicalStatus.AVAILABLE) null else request.injuryDescription
        val expectedReturn = if (request.status == ClinicalStatus.AVAILABLE) null else request.expectedReturn

        val existing = athleteClinicalStatusRepository.findByTeamIdAndAthleteId(teamId, athleteId)
        return if (existing != null) {
            existing.status = request.status
            existing.injuryDescription = injuryDescription
            existing.expectedReturn = expectedReturn
            existing.notes = request.notes
            athleteClinicalStatusRepository.save(existing)
        } else {
            val newStatus = AthleteClinicalStatus(
                team = team,
                athlete = athlete,
                status = request.status,
                injuryDescription = injuryDescription,
                expectedReturn = expectedReturn,
                notes = request.notes,
            )
            athleteClinicalStatusRepository.save(newStatus)
        }
    }
}
