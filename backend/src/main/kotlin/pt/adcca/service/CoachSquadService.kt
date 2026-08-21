package pt.adcca.service

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.ClinicalStatusResponse
import pt.adcca.controller.dto.SquadAthleteResponse
import pt.adcca.controller.dto.UpdateClinicalStatusRequest
import pt.adcca.error.ForbiddenException
import pt.adcca.error.NotFoundException
import pt.adcca.model.AthleteClinicalStatus
import pt.adcca.model.enums.ClinicalStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.AthleteClinicalStatusRepository
import pt.adcca.repository.TeamRepository
import java.util.UUID

@Service
class CoachSquadService(
    private val teamRepository: TeamRepository,
    private val athleteClinicalStatusRepository: AthleteClinicalStatusRepository,
    private val documentService: DocumentService,
) {

    fun getSquad(teamId: UUID, coachId: UUID): List<SquadAthleteResponse> {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException("Equipa não encontrada")

        validateCoachMembership(team.coaches.map { it.id!! }, coachId)

        val clinicalStatuses = athleteClinicalStatusRepository.findByTeamId(teamId)
            .associateBy { it.athlete.id }

        return team.teamAthletes.map { ta ->
            val athlete = ta.athlete
            val clinicalStatus = clinicalStatuses[athlete.id]
            val photoUrl = getPhotoUrl(athlete.id!!)

            SquadAthleteResponse(
                athleteId = athlete.id!!,
                name = athlete.name,
                birthDate = athlete.birthDate.toString(),
                gender = athlete.gender.name,
                jerseyNumber = ta.jerseyNumber,
                photoUrl = photoUrl,
                healthNumber = athlete.healthNumber,
                height = athlete.height,
                weight = athlete.weight,
                clinicalStatus = clinicalStatus?.let {
                    ClinicalStatusResponse(
                        status = it.status,
                        injuryDescription = it.injuryDescription,
                        expectedReturn = it.expectedReturn,
                        notes = it.notes,
                        updatedAt = it.updatedAt,
                    )
                },
            )
        }.sortedWith(compareBy(nullsLast()) { it.jerseyNumber })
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

        validateCoachMembership(team.coaches.map { it.id!! }, coachId)

        val teamAthlete = team.teamAthletes.find { it.athlete.id == athleteId }
            ?: throw NotFoundException("Atleta não encontrado nesta equipa")

        val athlete = teamAthlete.athlete
        val clinicalStatus = upsertClinicalStatus(team, athlete, teamId, athleteId, request)
        val photoUrl = getPhotoUrl(athlete.id!!)

        return SquadAthleteResponse(
            athleteId = athlete.id!!,
            name = athlete.name,
            birthDate = athlete.birthDate.toString(),
            gender = athlete.gender.name,
            jerseyNumber = teamAthlete.jerseyNumber,
            photoUrl = photoUrl,
            healthNumber = athlete.healthNumber,
            height = athlete.height,
            weight = athlete.weight,
            clinicalStatus = ClinicalStatusResponse(
                status = clinicalStatus.status,
                injuryDescription = clinicalStatus.injuryDescription,
                expectedReturn = clinicalStatus.expectedReturn,
                notes = clinicalStatus.notes,
                updatedAt = clinicalStatus.updatedAt,
            ),
        )
    }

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

    private fun validateCoachMembership(coachIds: List<UUID>, coachId: UUID) {
        if (coachId !in coachIds) {
            throw ForbiddenException("Não tem permissão para aceder a esta equipa")
        }
    }

    private fun getPhotoUrl(athleteId: UUID): String? {
        return documentService.getDocuments(EntityType.ATHLETE, athleteId)
            .find { it.docType == DocumentType.PHOTO.name }
            ?.downloadUrl
    }
}
