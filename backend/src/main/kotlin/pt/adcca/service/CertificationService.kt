package pt.adcca.service

import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.CertificationFile
import pt.adcca.controller.dto.CertificationFileResponse
import pt.adcca.controller.dto.CertificationResponse
import pt.adcca.controller.dto.CertificationTeamResponse
import pt.adcca.controller.dto.InjuryRegisterResponse
import pt.adcca.controller.dto.InjuryRegisterRow
import pt.adcca.controller.dto.WeekMapSlotResponse
import pt.adcca.controller.dto.WeekMapTeamResponse
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.AthleteInjury
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.model.enums.AgeBand
import pt.adcca.repository.AthleteInjuryRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamRepository

/**
 * What the app holds for the club's FPF certification ("Entidade Formadora"), one season at a time and
 * for futsal only: each team's training dossier, the injury register and the weekly training map.
 */
@Service
class CertificationService(
    private val seasonRepository: SeasonRepository,
    private val teamRepository: TeamRepository,
    private val coachRepository: CoachRepository,
    private val injuryRepository: AthleteInjuryRepository,
    private val squadService: CoachSquadService,
    private val records: DossierRecordsReader,
    private val files: CertificationFileService,
) {

    @Transactional(readOnly = true)
    fun overview(season: String?, now: Instant = Instant.now()): CertificationResponse {
        val chosen = season(season)
        val teams = teams(chosen.name)
        val saved = files.of(teams.map { it.id!! } + chosen.id!!)
        val clubFiles = saved[chosen.id].orEmpty()
        val map = clubFiles[CertificationFile.WEEK_MAP]
        val completed = clubFiles[CertificationFile.WEEK_MAP_DONE]
        return CertificationResponse(
            season = chosen.name,
            teams = teams.map { team ->
                val teamRecords = records.read(team, now)
                CertificationTeamResponse(
                    id = team.id!!,
                    name = team.name,
                    level = team.activity.level,
                    athletes = teamRecords.squad.size,
                    checks = records.checks(team, teamRecords),
                    dossier = saved[team.id].orEmpty()[CertificationFile.DOSSIER],
                )
            },
            injuries = injuries(teams, chosen.name).size,
            injuryRegister = clubFiles[CertificationFile.INJURIES],
            weekMap = map,
            completedWeekMap = completed,
            weekMapFinished = isFinished(map, completed),
            map = teams.map { weekOf(it) },
        )
    }

    @Transactional(readOnly = true)
    fun injuryRegister(season: String?): InjuryRegisterResponse {
        val name = season(season).name
        val teams = teams(name)
        val rows = injuries(teams, name)
        val seats = teams.flatMap { team -> team.teamAthletes.map { it.athlete to team.activity.level } }
        val names = seats.associate { (athlete, _) -> athlete.id!! to athlete.name }
        val levels = seats.groupBy({ it.first.id!! }, { it.second })
        val coaches = coachRepository.findAllById(rows.mapNotNull { it.createdBy }.toSet())
            .associate { it.id!! to it.name }
        return InjuryRegisterResponse(
            season = name,
            rows = rows.map { injury ->
                InjuryRegisterRow(
                    startedOn = injury.startedOn,
                    athlete = names.getValue(injury.athleteId),
                    level = levels.getValue(injury.athleteId).distinct().joinToString(" / "),
                    kind = injury.kind,
                    bodyPart = injury.bodyPart,
                    description = injury.description,
                    notes = injury.notes,
                    returnedOn = injury.endedOn,
                    recordedBy = coaches[injury.createdBy],
                )
            },
        )
    }

    private fun season(name: String?): Season =
        (if (name == null) seasonRepository.findByIsActiveTrue() else seasonRepository.findByName(name))
            .orElseThrow { NotFoundException(Messages.SEASON_NOT_FOUND) }

    /** The season's futsal teams that belong to an escalão, youngest first. */
    private fun teams(season: String): List<Team> =
        teamRepository.findBySeasonAndSport(season, SportRules.FUTSAL)
            .filter { AgeBand.ofLevel(it.activity.level) != null }
            .sortedWith(compareBy({ AgeBand.ofLevel(it.activity.level) }, { it.name }))

    /** The injuries that began in the season, from August to July, oldest first. */
    private fun injuries(teams: List<Team>, season: String): List<AthleteInjury> {
        val year = CalendarRules.seasonStartYear(season)
        val from = LocalDate.of(year, FIRST_MONTH, 1)
        val until = from.plusYears(1)
        val ids: Set<UUID> = teams.flatMap { team -> team.teamAthletes.map { it.athlete.id!! } }.toSet()
        return injuryRepository.findByAthleteIdIn(ids)
            .filter { it.startedOn >= from && it.startedOn < until }
            .sortedBy { it.startedOn }
    }

    private fun weekOf(team: Team): WeekMapTeamResponse {
        val activitySlots = team.activity.schedule
        val band = AgeBand.ofLevel(team.activity.level)!!
        return WeekMapTeamResponse(
            teamId = team.id!!,
            name = team.name,
            level = team.activity.level,
            location = team.activity.location,
            athletes = squadService.activeSquad(team).size,
            slots = (team.schedule ?: activitySlots)
                .sortedWith(compareBy({ it.weekday.ordinal }, { it.startTime }))
                .map { slot ->
                    WeekMapSlotResponse(
                        weekday = slot.weekday.name,
                        startTime = slot.startTime,
                        endTime = slot.endTime,
                        minutes = Duration.between(
                            LocalTime.parse(slot.startTime),
                            LocalTime.parse(slot.endTime),
                        ).toMinutes().toInt(),
                        // Said once, on the activity, even when the team has its own list of trainings.
                        courtShare = activitySlots.firstOrNull { it.sameTimeAs(slot) }?.courtShare,
                    )
                },
            needsFullCourt = band >= AgeBand.U15,
        )
    }

    /** A map made again needs the medical names written in again. */
    private fun isFinished(map: CertificationFileResponse?, completed: CertificationFileResponse?): Boolean =
        completed != null && (map == null || completed.savedAt >= map.savedAt)

    private companion object {
        const val FIRST_MONTH = 8
    }
}
