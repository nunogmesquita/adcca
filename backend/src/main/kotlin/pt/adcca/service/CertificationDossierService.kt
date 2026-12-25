package pt.adcca.service

import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.DossierAttendance
import pt.adcca.controller.dto.DossierGame
import pt.adcca.controller.dto.DossierPlayer
import pt.adcca.controller.dto.DossierResponse
import pt.adcca.controller.dto.DossierSession
import pt.adcca.controller.dto.WeekPlanResponse
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.enums.EntityType
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.TeamCompetitionRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.service.PlayerEvaluationService.Companion.toDto

/** Everything a team's training dossier prints, in one read. Behaviour is in it, so it is for admins only. */
@Service
class CertificationDossierService(
    private val teamRepository: TeamRepository,
    private val athleteRepository: AthleteRepository,
    private val competitionRepository: TeamCompetitionRepository,
    private val records: DossierRecordsReader,
    private val squadService: CoachSquadService,
    private val calendarService: TeamCalendarService,
    private val seasonPlanService: SeasonPlanService,
    private val weekPlanService: WeekPlanService,
    private val utPlanService: UtPlanService,
    private val evaluations: PlayerEvaluationService,
    private val documentService: DocumentService,
) {

    /** [from] and [to] pick the weeks and trainings printed one by one; the rest covers the season so far. */
    @Transactional(readOnly = true)
    fun dossier(teamId: UUID, from: LocalDate?, to: LocalDate?, now: Instant = Instant.now()): DossierResponse {
        val team = teamRepository.findByIdWithDetails(teamId)?.takeIf { it.activity.sport == SportRules.FUTSAL }
            ?: throw NotFoundException(Messages.TEAM_NOT_FOUND.format(teamId))
        val saved = records.read(team, now)
        val calendar = calendarService.seasonAsAdmin(teamId)
        val trainings = saved.trainings.filter {
            val day = DossierRecordsReader.day(it)
            (from == null || day >= from) && (to == null || day <= to)
        }
        val plans = utPlanService.plansAsAdmin(trainings.map { it.id!! })
        return DossierResponse(
            teamId = teamId,
            teamName = team.name,
            sport = team.activity.sport,
            level = team.activity.level,
            season = team.activity.season,
            coaches = team.coaches.map { it.name }.sorted(),
            withPerformance = PlayerEvaluationService.ratesPerformance(team),
            competitions = competitionRepository
                .findByTeamIdAndSeasonOrderByCreatedAtAsc(teamId, team.activity.season)
                .map { listOfNotNull(it.competitionName, it.phase).joinToString(", ") },
            players = players(team, saved),
            plan = seasonPlanService.planAsAdmin(teamId),
            calendar = calendar,
            weeks = weeks(teamId, trainings.map { DossierRecordsReader.mondayOf(it) }.distinct()),
            sessions = trainings.mapNotNull { training ->
                plans[training.id]?.let { DossierSession(training.id!!, it) }
            },
            attendance = saved.attendance.mapNotNull { row ->
                row.athleteId?.let { DossierAttendance(row.eventId, it, row.status, row.absenceReason) }
            },
            games = games(saved),
        )
    }

    private fun weeks(teamId: UUID, mondays: List<LocalDate>): List<WeekPlanResponse> =
        mondays.map { weekPlanService.weekAsAdmin(teamId, it) }

    private fun players(team: Team, saved: DossierRecords): List<DossierPlayer> {
        val rated = evaluations.of(saved.squad, team.activity.season)
        val photos = documentService.getPhotoUrls(EntityType.ATHLETE, saved.squad)
        val attendance = AttendanceRules.summary(saved.attendance.groupBy { it.eventId }, saved.squad)
        return squadService.activeSquad(team)
            .sortedWith(compareBy(nullsLast<Int>()) { member: TeamAthlete -> member.jerseyNumber })
            .map { member ->
                val id = member.athlete.id!!
                val (sessions, attended) = attendance.getValue(id)
                DossierPlayer(
                    athleteId = id,
                    name = member.athlete.name,
                    birthDate = member.athlete.birthDate,
                    jerseyNumber = member.jerseyNumber,
                    position = member.position,
                    height = member.athlete.height,
                    weight = member.athlete.weight,
                    photoUrl = photos[id],
                    sessions = sessions,
                    attended = attended,
                    percent = AttendanceRules.percent(sessions, attended),
                    evaluations = rated[id].orEmpty().mapValues { (_, row) -> row.toDto() },
                )
            }
    }

    private fun games(saved: DossierRecords): List<DossierGame> {
        val called = saved.callUps.values.flatMap { callUp -> callUp.players.map { it.athleteId } }.toSet()
        val names = athleteRepository.findAllById(called).associate { it.id!! to it.name }
        return saved.games.map { game ->
            val id = game.id!!
            DossierGame(
                eventId = id,
                called = saved.callUps[id]?.players.orEmpty().mapNotNull { names[it.athleteId] }.sorted(),
                ratings = saved.ratings[id].orEmpty().associate { it.half to it.ratings },
                notes = saved.gameNotes[id],
            )
        }
    }
}
