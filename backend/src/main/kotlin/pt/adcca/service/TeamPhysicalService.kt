package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.OpenInjuryResponse
import pt.adcca.controller.dto.PhysicalAthleteResponse
import pt.adcca.model.enums.EntityType

/** The squad as the physical tab shows it: who may be monitored, who is injured, and each one's load. */
@Service
class TeamPhysicalService(
    private val coachTeamAccess: CoachTeamAccess,
    private val squadService: CoachSquadService,
    private val injuryService: InjuryService,
    private val loadService: AthleteLoadService,
    private val documentService: DocumentService,
) {

    @Transactional(readOnly = true)
    fun overview(teamId: UUID, coachId: UUID): List<PhysicalAthleteResponse> {
        val team = coachTeamAccess.open(teamId, coachId, TeamAccess.READ, Feature.PHYSICAL)
        val squad = squadService.activeSquad(team).sortedWith(compareBy(nullsLast()) { it.jerseyNumber })
        val ids = squad.map { it.athlete.id!! }
        val injuries = injuryService.open(ids)
        val photos = documentService.getPhotoUrls(EntityType.ATHLETE, ids)
        val features = TeamFeatures.of(team)
        val showLoad = features.loadNumbers
        return squad.map { member ->
            val id = member.athlete.id!!
            val load = if (showLoad) loadService.load(id) else null
            PhysicalAthleteResponse(
                athleteId = id,
                name = member.athlete.name,
                jerseyNumber = member.jerseyNumber,
                birthDate = member.athlete.birthDate,
                injury = injuries[id]?.let { OpenInjuryResponse(it.startedOn, it.description) },
                weekLoad = load?.weekLoad,
                weekChangePercent = load?.weekChangePercent,
                photoUrl = photos[id],
                position = member.position,
            )
        }
    }
}
