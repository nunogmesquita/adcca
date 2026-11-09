package pt.adcca.service

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.OpenInjuryResponse
import pt.adcca.controller.dto.PhysicalAthleteResponse
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.repository.TeamRepository

/** The squad as the physical tab shows it: who may be monitored, who is injured, and each one's load. */
@Service
class TeamPhysicalService(
    private val teamRepository: TeamRepository,
    private val squadService: CoachSquadService,
    private val consentService: PhysicalConsentService,
    private val injuryService: InjuryService,
    private val reportService: PhysicalReportService,
    private val growthService: GrowthService,
) {

    @Transactional(readOnly = true)
    fun overview(teamId: UUID, coachId: UUID): List<PhysicalAthleteResponse> {
        val team = teamRepository.findByIdWithDetails(teamId)
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        CoachTeamAccess.requireFeature(team, coachId, Feature.PHYSICAL)
        val squad = squadService.activeSquad(team).sortedWith(compareBy(nullsLast()) { it.jerseyNumber })
        val ids = squad.map { it.athlete.id!! }
        val consent = consentService.grantedFor(ids)
        val injuries = injuryService.open(ids)
        val features = TeamFeatures.of(team)
        val showLoad = features.loadNumbers
        val maturity = if (features.maturity) {
            growthService.maturity(squad.map { it.athlete })
        } else {
            emptyMap()
        }
        return squad.map { member ->
            val id = member.athlete.id!!
            val load = if (consent[id] == true && showLoad) reportService.report(id, HistoryScope.ALL).load else null
            PhysicalAthleteResponse(
                athleteId = id,
                name = member.athlete.name,
                jerseyNumber = member.jerseyNumber,
                birthDate = member.athlete.birthDate,
                consent = consent[id] == true,
                injury = injuries[id]?.let {
                    OpenInjuryResponse(
                        it.id!!,
                        it.startedOn,
                        it.description.takeIf { consent[id] == true },
                        it.expectedReturn.takeIf { consent[id] == true },
                        it.stage.takeIf { consent[id] == true },
                    )
                },
                weekLoad = load?.weekLoad,
                weekChangePercent = load?.weekChangePercent,
                maturity = maturity[id],
            )
        }
    }
}
