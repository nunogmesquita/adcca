package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.ClinicalStatusResponse
import pt.adcca.controller.dto.SquadAthleteResponse
import pt.adcca.controller.dto.UpdateClinicalStatusRequest
import pt.adcca.error.NotFoundException
import pt.adcca.model.AthleteClinicalStatus
import pt.adcca.model.TeamAthlete
import pt.adcca.model.enums.ClinicalStatus
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.AthleteClinicalStatusRepository
import pt.adcca.repository.TeamRepository

@Service
class CoachSquadService(
    private val teamRepository: TeamRepository,
    private val athleteClinicalStatusRepository: AthleteClinicalStatusRepository,
    private val documentService: DocumentService,
) {

    fun getSquad(teamId: UUID, coachId: UUID): List<SquadAthleteResponse> {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException("Equipa não encontrada")

        CoachTeamAccess.require(team, coachId)

        val clinicalStatuses = athleteClinicalStatusRepository.findByTeamId(teamId)
            .associateBy { it.athlete.id }
        val photoUrls = documentService.getPhotoUrls(EntityType.ATHLETE, team.teamAthletes.map { it.athlete.id!! })

        return team.teamAthletes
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

        val teamAthlete = team.teamAthletes.find { it.athlete.id == athleteId }
            ?: throw NotFoundException("Atleta não encontrado nesta equipa")

        val clinicalStatus = upsertClinicalStatus(team, teamAthlete.athlete, teamId, athleteId, request)
        val photoUrl = documentService.getPhotoUrls(EntityType.ATHLETE, listOf(athleteId))[athleteId]

        return teamAthlete.toSquadResponse(clinicalStatus, photoUrl)
    }

    private fun TeamAthlete.toSquadResponse(status: AthleteClinicalStatus?, photoUrl: String?) =
        SquadAthleteResponse(
            athleteId = athlete.id!!,
            name = athlete.name,
            birthDate = athlete.birthDate.toString(),
            gender = athlete.gender.name,
            jerseyNumber = jerseyNumber,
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
        team: pt.adcca.model.Team,
        athlete: pt.adcca.model.Athlete,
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
